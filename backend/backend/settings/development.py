# settings/development.py
from .base import *
CORS_ALLOW_ALL_ORIGINS = True
ALLOWED_HOSTS = ['*']
SECRET_KEY = SECRET_KEY or "local-development-only"
