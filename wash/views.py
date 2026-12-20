import json, re, math
from django.conf import settings
from django.contrib.auth.models import User
from django.contrib.auth import authenticate
from django.contrib.sessions.backends.db import SessionStore
from django.core.cache import cache
from django.db import transaction, IntegrityError
from django.db.models import Avg
from django.http import JsonResponse
from django.urls import path
from django.utils import timezone
from google.oauth2 import id_token
from google.auth.transport.requests import Request
from .models import Shop, Ticket


def require(ok, msg="Action not permitted"):
    if not ok:
        raise ValueError(msg)


def field(a, k, size=80):
    s = a.get(k)
    require(isinstance(s, str) and s.strip() and len(s) <= size, "Check " + k)
    return s.strip()


def account(a):
    name = field(a, "login", 40).lower()
    require(
        re.fullmatch(r"[a-z0-9_.-]{3,40}", name),
        "Use 3–40 letters, numbers, dots, dashes or underscores",
    )
    pw = field(a, "password", 128)
    require(len(pw) >= 10, "Use at least 10 password characters")
    return User.objects.create_user(name, password=pw)


def quote(v, s, model):
    require(type(v) == int and type(s) == int and 0 <= v <= 3 and 0 <= s <= 2)
    large = v == 2 and re.search(
        "innova|fortuner|scorpio|safari|xuv700|suv|ertiga", model, re.I
    )
    return ([100, 180, 300, 650][v] + (100 if large else 0)) * [1, 2, 4][s], (
        [15, 20, 30, 50][v] + (10 if large else 0)
    ) * [1, 2, 3][s]


def remaining(j):
    if j.stage == 2:
        return 5
    if j.stage == 1:
        return max(
            5, j.minutes - math.floor((timezone.now() - j.started).total_seconds() / 60)
        )
    return j.minutes


def snapshot(u):
    role = "admin" if u.is_superuser else "owner" if hasattr(u, "shop") else "customer"
    shops = {
        s.id: dict(
            id=s.id,
            name=s.name,
            owner=s.contact,
            prices=s.prices,
            ownerLogin=s.owner.username if role == "admin" else None,
            address=s.address,
            open=s.opened,
            rating=round(s.score, 1) if s.score else None,
            count=0,
            wait=0,
        )
        for s in Shop.objects.select_related("owner")
        .annotate(score=Avg("ticket__rating"))
        .order_by("id")
    }
    jobs = []
    for j in Ticket.objects.filter(stage__lt=3).order_by("id"):
        shop = shops.get(j.shop_id)
        if not shop:
            continue
        if j.customer_id == u.id or role == "owner" and u.shop.id == j.shop_id:
            jobs.append(
                dict(
                    id=j.id,
                    shop=j.shop_id,
                    model=j.model,
                    plate=j.plate,
                    vehicle=j.vehicle,
                    service=j.service,
                    stage=j.stage,
                    price=j.price,
                    ahead=shop["count"],
                    wait=shop["wait"],
                    work=remaining(j),
                )
            )
        shop["count"] += 1
        shop["wait"] += remaining(j)
    if role == "customer":
        j = Ticket.objects.filter(customer=u, stage=3).order_by("-id").first()
        if j and not jobs:
            jobs.append(
                dict(
                    id=j.id,
                    shop=j.shop_id,
                    model=j.model,
                    plate=j.plate,
                    vehicle=j.vehicle,
                    service=j.service,
                    stage=3,
                    price=j.price,
                    rating=j.rating,
                )
            )
    history = []
    if role != "admin":
        finished = Ticket.objects.filter(stage=3)
        finished = (
            finished.filter(shop=u.shop)
            if role == "owner"
            else finished.filter(customer=u)
        )
        history = list(
            finished.order_by("-id").values(
                "id", "shop_id", "service", "price", "model", "plate", "rating"
            )[:20]
        )
    return dict(
        history=history,
        hasPassword=u.has_usable_password(),
        role=role,
        username=u.first_name or u.username,
        shops=[shops[u.shop.id]] if role == "owner" else list(shops.values()),
        jobs=jobs,
    )


@transaction.atomic
def update(u, a, op):
    if op == "add":
        require(u.is_superuser)
        Shop.objects.create(
            owner=account(a),
            name=field(a, "name"),
            contact=field(a, "owner"),
            address=field(a, "address", 160),
        )
        return
    if op == "password":
        require(u.check_password(field(a, "old", 128)), "Incorrect current password")
        pw = field(a, "password", 128)
        require(len(pw) >= 10, "Use at least 10 characters")
        u.set_password(pw)
        u.save()
        return
    shop = Shop.objects.select_for_update().get(pk=a.get("shop"))
    owns = shop.owner_id == u.id
    if op == "prices":
        require(owns)
        rows=a.get("prices")
        require(isinstance(rows,list) and len(rows)<=100,"Up to 100 price rules")
        for row in rows:
            require(type(row.get("vehicle"))==int and 0<=row["vehicle"]<=3)
            require(type(row.get("service"))==int and 0<=row["service"]<=2)
            require(type(row.get("amount"))==int and 0<=row["amount"]<=1000000)
            require(isinstance(row.get("model"),str) and len(row["model"])<=80)
        shop.prices=rows;shop.save();return
    if op == "toggle":
        require(owns)
        shop.opened = not shop.opened
        shop.save()
        return
    if op == "join":
        require(
            not u.is_staff and not hasattr(u, "shop") and shop.opened,
            "Bookings unavailable",
        )
        model = field(a, "model")
        plate = re.sub("[ -]", "", field(a, "plate")).upper()
        require(re.fullmatch("[A-Z0-9]{4,16}", plate), "Enter a valid registration")
        price, minutes = quote(a.get("vehicle"), a.get("service"), model)
        rules=[r for r in shop.prices if r["vehicle"]==a["vehicle"] and r["service"]==a["service"]]
        exact=[r for r in rules if r["model"].strip().lower()==model.strip().lower()]
        fallback=[r for r in rules if not r["model"].strip()]
        require(exact or fallback,"Owner has not set a price for this vehicle and service")
        price=(exact or fallback)[-1]["amount"]
        Ticket.objects.create(
            customer=u,
            shop=shop,
            plate=plate,
            model=model,
            vehicle=a["vehicle"],
            service=a["service"],
            price=price,
            minutes=minutes,
        )
        return
    j = Ticket.objects.select_for_update().get(pk=a.get("id"), shop=shop)
    require(j.stage == a.get("stage"), "Ticket changed. Refresh and retry.")
    if op == "cancel":
        require(j.stage == 0 and (owns or j.customer_id == u.id))
        j.delete()
        return
    if op == "rate":
        require(
            j.customer_id == u.id
            and j.stage == 3
            and not j.rating
            and type(a.get("rating")) == int
            and 1 <= a["rating"] <= 5
        )
        j.rating = a["rating"]
        j.save()
        return
    require(
        op == "advance"
        and owns
        and j == Ticket.objects.filter(shop=shop, stage__lt=3).order_by("id").first()
    )
    if not j.stage:
        j.started = timezone.now()
    j.stage += 1
    j.save()


def api(request):
    if request.method != "POST" or request.content_type != "application/json":
        return JsonResponse({}, status=405)
    try:
        a = json.loads(request.body)
        require(isinstance(a, dict))
        op = a.get("op")
        session = SessionStore(
            request.headers.get("Authorization", "").removeprefix("Bearer ") or None
        )
        if op in ("login", "signup", "google"):
            key = (
                "limit:"
                + request.META.get("HTTP_X_FORWARDED_FOR", request.META["REMOTE_ADDR"])
                .split(",")[-1]
                .strip()
            )
            cache.add(key, 0, 60)
            require(cache.incr(key) <= 30, "Please wait a minute and retry")
            if op == "signup":
                u = account(a)
            elif op == "google":
                require(settings.GOOGLE_CLIENT_ID, "Google sign-in is pending setup")
                try:
                    claims = id_token.verify_oauth2_token(
                        field(a, "credential", 8192),
                        Request(),
                        settings.GOOGLE_CLIENT_ID,
                    )
                except Exception:
                    raise ValueError("Google verification failed")
                require(claims.get("email_verified") is True)
                u, _ = User.objects.get_or_create(
                    username="google:" + claims["sub"],
                    defaults={
                        "first_name": claims.get("given_name", "Customer")[:100],
                        "password": "!",
                    },
                )
                require(u.is_active and not u.is_staff and not hasattr(u, "shop"))
            else:
                u = authenticate(
                    username=field(a, "login").lower(),
                    password=field(a, "password", 128),
                )
                require(u, "Invalid username or password")
            session = SessionStore()
            session["uid"] = u.pk
            session["stamp"] = u.get_session_auth_hash()
            session.create()
        else:
            u = User.objects.filter(pk=session.get("uid"), is_active=True).first()
            if not u or u.get_session_auth_hash() != session.get("stamp"):
                return JsonResponse({}, status=401)
            if op == "logout":
                session.flush()
                return JsonResponse({})
            if op != "read":
                update(u, a, op)
            if op == "password":
                session.flush()
                return JsonResponse({}, status=401)
        response = JsonResponse(dict(**snapshot(u), token=session.session_key))
        response["Cache-Control"] = "no-store"
        return response
    except IntegrityError:
        return JsonResponse(
            {"error": "Username taken or vehicle/customer already queued."}, status=409
        )
    except (Shop.DoesNotExist, Ticket.DoesNotExist, TypeError, KeyError):
        return JsonResponse({"error": "Invalid request"}, status=400)
    except ValueError as e:
        return JsonResponse(
            {"error": str(e) if type(e) == ValueError else "Invalid request"},
            status=400,
        )


def health(request):
    return JsonResponse(
        {
            "ready": User.objects.filter(is_superuser=True).exists(),
            "google": settings.GOOGLE_CLIENT_ID,
        }
    )


urlpatterns = [path("api", api), path("health", health)]
