# Read by gunicorn on its own (it looks for this file in the working directory).
import logging

# Load the app once and share its memory between the workers
preload_app = True

# The worker heartbeat file must not wait on a slow disk
worker_tmp_dir = "/dev/shm"

# When the server is short on memory the first request can be slow. Let it finish: a worker
# stopped halfway loses its progress, and the next request starts from zero again
timeout = 120


def when_ready(server):
    """
    Load the reference data (foods, nutrients, biochemicals, diseases) before the first visitor needs it.
    Restart the backend after running create_admin on a live server, so it reads the new data.
    """
    from django.db import connections

    try:
        from django.urls import get_resolver
        from adminpanel.models import NutrientWeight, FoodNutrient

        get_resolver().url_patterns

        # A new server starts with an empty database, the data then loads on the first request
        if not (FoodNutrient.objects.exists() and NutrientWeight.objects.exists()):
            return

        from utils.biometrics_handler import BiometricsHandler
        from utils.conditions_handler import ConditionsHandler
        from utils.diagnosis_handler import DiagnosisHandler
        from utils.objects_handler import ObjectsHandler

        BiometricsHandler()
        ConditionsHandler()
        DiagnosisHandler()
        ObjectsHandler().get_biochemicals()
        ObjectsHandler().get_food_nutrients()
    except Exception as e:
        logging.getLogger(__name__).warning(f"Reference data was not preloaded: {e}")
    finally:
        # Every worker must open its own database connection
        connections.close_all()
