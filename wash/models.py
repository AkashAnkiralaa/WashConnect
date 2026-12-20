from django.contrib.auth.models import User
from django.db import models


class Shop(models.Model):
    owner = models.OneToOneField(User, on_delete=models.PROTECT)
    name = models.CharField(max_length=80)
    address = models.CharField(max_length=160)
    contact = models.CharField(max_length=80)
    prices = models.JSONField(default=list)
    opened = models.BooleanField(default=True)


class Ticket(models.Model):
    shop = models.ForeignKey(Shop, on_delete=models.PROTECT)
    customer = models.ForeignKey(User, on_delete=models.PROTECT)
    model = models.CharField(max_length=80)
    plate = models.CharField(max_length=16)
    vehicle = models.PositiveSmallIntegerField()
    service = models.PositiveSmallIntegerField()
    price = models.PositiveIntegerField()
    minutes = models.PositiveIntegerField()
    stage = models.PositiveSmallIntegerField(default=0)
    started = models.DateTimeField(null=True)
    rating = models.PositiveSmallIntegerField(null=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=[key], condition=models.Q(stage__lt=3), name="active_" + key
            )
            for key in ["customer", "plate"]
        ]
