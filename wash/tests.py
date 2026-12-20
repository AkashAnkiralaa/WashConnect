from django.test import TestCase, override_settings
from django.contrib.auth.models import User
from unittest.mock import patch
import json


class BookingTest(TestCase):
    def call(self, op, token="", expected=200, **kw):
        r = self.client.post(
            "/api",
            json.dumps(dict(op=op, **kw)),
            content_type="application/json",
            HTTP_AUTHORIZATION="Bearer " + token,
        )
        self.assertEqual(r.status_code, expected, r.content)
        return r.json()

    def test_queue(self):
        pw = "examplePassword123"
        User.objects.create_superuser(username="admin", password=pw)
        admin = self.call("login", login="admin", password=pw)["token"]
        self.assertEqual(self.call("read", admin)["shops"], [])
        fields = dict(
            login="owner1",
            password=pw,
            owner="Name",
            address="Main street",
            name="Shop",
        )
        user = self.call("signup", login="driver", password=pw)["token"]
        self.call("add", user, 400, **fields)
        shop = self.call("add", admin, **fields)["shops"][0]["id"]
        owner = self.call("login", login="owner1", password=pw)["token"]
        self.call("prices",owner,shop=shop,prices=[dict(vehicle=2,service=0,model="",amount=450)])
        args = dict(shop=shop, vehicle=2, service=0, model="Swift", plate="TEST123")
        j = self.call("join", user, **args)["jobs"][0]
        self.call("join", user, 409, **args)
        self.assertEqual(self.call("read", owner)["jobs"][0]["id"], j["id"])
        self.assertEqual(self.call("read", admin)["jobs"], [])
        self.call("advance", user, 400, id=j["id"], shop=shop, stage=0)
        for stage in range(3):
            self.call("advance", owner, id=j["id"], shop=shop, stage=stage)
            self.assertEqual(self.call("read", user)["jobs"][0]["stage"], stage + 1)
        self.assertEqual(
            self.call("rate", user, id=j["id"], shop=shop, stage=3, rating=5)["shops"][
                0
            ]["rating"],
            5,
        )
        self.assertEqual(self.call("read", admin)["shops"][0]["ownerLogin"], "owner1")
        self.assertIsNone(self.call("read", user)["shops"][0]["ownerLogin"])
        self.assertEqual(self.call("read", owner)["history"][0]["id"], j["id"])
        self.assertEqual(self.call("read", user)["history"][0]["rating"], 5)
        self.call("password", admin, 401, old=pw, password="another-password")
        self.call("read", admin, 401)

    @override_settings(GOOGLE_CLIENT_ID="client")
    @patch("wash.views.id_token.verify_oauth2_token")
    def test_google(self, verify):
        verify.return_value = {"email_verified": True, "sub": "123"}
        self.assertEqual(self.call("google", credential="test")["role"], "customer")
        self.call("google", credential="test")
        self.assertEqual(User.objects.count(), 1)
        verify.return_value = {"email_verified": False, "sub": "456"}
        self.call("google", expected=400, credential="test")
