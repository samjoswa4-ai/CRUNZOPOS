from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from django.contrib.auth import get_user_model

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    """
    Serializer for returning authenticated user profiles with role attributes.
    """
    is_admin = serializers.BooleanField(read_only=True)
    is_staff_member = serializers.BooleanField(read_only=True)

    class Meta:
        model = User
        fields = (
            'id',
            'email',
            'full_name',
            'role',
            'is_admin',
            'is_staff_member',
            'is_active',
            'is_staff',
            'date_joined',
        )
        read_only_fields = fields


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """
    Custom JWT serializer that validates credentials and embeds
    role, user profile, and custom claims into the response and token.
    """

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)

        # Custom claims embedded into the JWT token payload
        token['email'] = user.email
        token['full_name'] = user.full_name
        token['role'] = user.role
        token['is_admin'] = user.is_admin
        token['is_staff_member'] = user.is_staff_member

        return token

    def validate(self, attrs):
        data = super().validate(attrs)

        # Append serialized user profile to the login response payload
        data['user'] = UserSerializer(self.user).data
        return data
