from django.test import TestCase, Client
from rest_framework import status

class FoundationSetupTests(TestCase):
    def setUp(self):
        self.client = Client()

    def test_health_check_endpoint(self):
        """Verify that the health check endpoint returns 200 OK with proper configuration"""
        response = self.client.get('/api/health/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        self.assertEqual(data.get('status'), 'ok')
        self.assertEqual(data.get('database_configured'), 'PostgreSQL')
        self.assertEqual(data.get('service'), 'CRUNZO Business API')

    def test_cors_headers_configured(self):
        """Verify that CORS middleware responds to allowed origins"""
        response = self.client.get(
            '/api/health/',
            HTTP_ORIGIN='http://localhost:5173'
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.headers.get('Access-Control-Allow-Origin'), 'http://localhost:5173')
