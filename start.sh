set -eu
python manage.py migrate --noinput
python manage.py shell -c 'import os; from django.contrib.auth.models import User; User.objects.get_or_create(username="admin", defaults={"password":os.environ["ADMIN_HASH"],"is_staff":True,"is_superuser":True})'
exec gunicorn wash.wsgi --bind 0.0.0.0:${PORT:-8000} --workers 1 --threads 3 --timeout 90
