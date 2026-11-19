from django.test import TestCase
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status

User = get_user_model()


class AuthenticationAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin_password = 'AdminSecurePass123!'
        self.staff_password = 'StaffSecurePass123!'

        self.admin_user = User.objects.create_superuser(
            email='admin@crunzo.com',
            password=self.admin_password,
            full_name='Admin Manager',
            role=User.Role.ADMIN
        )

        self.staff_user = User.objects.create_user(
            email='staff@crunzo.com',
            password=self.staff_password,
            full_name='Staff Cashier',
            role=User.Role.STAFF
        )

        self.inactive_user = User.objects.create_user(
            email='inactive@crunzo.com',
            password='InactivePassword123!',
            full_name='Inactive Staff',
            role=User.Role.STAFF,
            is_active=False
        )

    def test_admin_login_success(self):
        """Test that Admin user logs in successfully and receives JWT tokens and Admin profile"""
        response = self.client.post('/api/auth/login/', {
            'email': 'admin@crunzo.com',
            'password': self.admin_password
        }, format='json')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)
        self.assertIn('user', response.data)

        user_data = response.data['user']
        self.assertEqual(user_data['email'], 'admin@crunzo.com')
        self.assertEqual(user_data['role'], 'ADMIN')
        self.assertTrue(user_data['is_admin'])
        self.assertFalse(user_data['is_staff_member'])

    def test_staff_login_success(self):
        """Test that Staff user logs in successfully and receives JWT tokens and Staff profile"""
        response = self.client.post('/api/auth/login/', {
            'email': 'staff@crunzo.com',
            'password': self.staff_password
        }, format='json')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)
        self.assertIn('user', response.data)

        user_data = response.data['user']
        self.assertEqual(user_data['email'], 'staff@crunzo.com')
        self.assertEqual(user_data['role'], 'STAFF')
        self.assertFalse(user_data['is_admin'])
        self.assertTrue(user_data['is_staff_member'])

    def test_login_invalid_password(self):
        """Test login fails with incorrect password"""
        response = self.client.post('/api/auth/login/', {
            'email': 'admin@crunzo.com',
            'password': 'WrongPassword123!'
        }, format='json')

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertNotIn('access', response.data)

    def test_login_nonexistent_email(self):
        """Test login fails when email does not exist"""
        response = self.client.post('/api/auth/login/', {
            'email': 'nonexistent@crunzo.com',
            'password': 'AnyPassword123!'
        }, format='json')

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_login_inactive_user(self):
        """Test login fails for inactive accounts"""
        response = self.client.post('/api/auth/login/', {
            'email': 'inactive@crunzo.com',
            'password': 'InactivePassword123!'
        }, format='json')

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_token_refresh(self):
        """Test obtaining a new access token using a valid refresh token"""
        login_res = self.client.post('/api/auth/login/', {
            'email': 'staff@crunzo.com',
            'password': self.staff_password
        }, format='json')

        refresh_token = login_res.data['refresh']

        refresh_res = self.client.post('/api/auth/refresh/', {
            'refresh': refresh_token
        }, format='json')

        self.assertEqual(refresh_res.status_code, status.HTTP_200_OK)
        self.assertIn('access', refresh_res.data)

    def test_profile_authenticated(self):
        """Test fetching user profile with valid Bearer token"""
        login_res = self.client.post('/api/auth/login/', {
            'email': 'admin@crunzo.com',
            'password': self.admin_password
        }, format='json')

        access_token = login_res.data['access']

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access_token}')
        profile_res = self.client.get('/api/auth/profile/')

        self.assertEqual(profile_res.status_code, status.HTTP_200_OK)
        self.assertEqual(profile_res.data['email'], 'admin@crunzo.com')
        self.assertEqual(profile_res.data['role'], 'ADMIN')
        self.assertTrue(profile_res.data['is_admin'])

    def test_profile_unauthenticated(self):
        """Test fetching profile without authorization token is rejected (401)"""
        self.client.credentials()  # Clear credentials
        profile_res = self.client.get('/api/auth/profile/')

        self.assertEqual(profile_res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_profile_invalid_token(self):
        """Test fetching profile with an invalid token is rejected (401)"""
        self.client.credentials(HTTP_AUTHORIZATION='Bearer invalid_token_xyz')
        profile_res = self.client.get('/api/auth/profile/')

        self.assertEqual(profile_res.status_code, status.HTTP_401_UNAUTHORIZED)
