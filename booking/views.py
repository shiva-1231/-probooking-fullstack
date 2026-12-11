from decimal import Decimal
from django.contrib.auth.models import User
from django.db import transaction
from rest_framework import generics, status
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response

from .models import (
    Booking,
    CSCDocumentRequest,
    CSCService,
    Order,
    Service,
    ServiceArea,
)
from .serializers import (
    BookingSerializer,
    CSCDocumentRequestSerializer,
    CSCServiceSerializer,
    OrderSerializer,
    ServiceSerializer,
)


@api_view(['GET'])
@permission_classes([AllowAny])
def check_serviceability(request):
    pincode = str(request.query_params.get('pincode', '')).strip()
    category = str(request.query_params.get('category', 'FOOD')).strip().upper()

    if len(pincode) != 6 or not pincode.isdigit():
        return Response(
            {
                'serviceable': False,
                'message': 'Kripya valid 6-digit pincode daalein.',
            },
            status=status.HTTP_200_OK,
        )

    area = ServiceArea.objects.filter(pincode=pincode, is_active=True).first()
    if not area:
        return Response(
            {
                'serviceable': False,
                'message': f'Pincode {pincode} par abhi service available nahi hai.',
            },
            status=status.HTTP_200_OK,
        )

    if category == 'FOOD':
        allowed = area.allow_food
        label = 'Hotel & Food delivery'
    elif category in ('ELEC', 'ELECTRICIAN'):
        allowed = area.allow_electrician
        label = 'Electrician services'
    elif category == 'CSC':
        allowed = area.allow_csc
        label = 'CSC Jan Sewa Kendra services'
    else:
        allowed = False
        label = 'Yeh category'

    if not allowed:
        return Response(
            {
                'serviceable': False,
                'message': f'{area.name} ({pincode}) mein {label} abhi available nahi hai.',
                'area_name': area.name,
                'city': area.city,
                'pincode': pincode,
            },
            status=status.HTTP_200_OK,
        )

    return Response(
        {
            'serviceable': True,
            'message': f'{area.name} ({pincode}) mein {label} available hai!',
            'area_name': area.name,
            'city': area.city,
            'pincode': pincode,
        },
        status=status.HTTP_200_OK,
    )


@api_view(['GET'])
@permission_classes([AllowAny])
def get_services(request):
    category = request.query_params.get('category')
    queryset = Service.objects.all()
    if category:
        queryset = queryset.filter(category=category.strip().upper())
    serializer = ServiceSerializer(queryset, many=True)
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_booking(request):
    serializer = BookingSerializer(data=request.data)
    if serializer.is_valid():
        serializer.save()
        return Response({"message": "Booking successful!"}, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([AllowAny])
def register_user(request):
    username = (request.data.get('username') or '').strip()
    password = request.data.get('password') or ''

    if not username or not password:
        return Response(
            {'error': 'Username aur password dono zaroori hain!'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if User.objects.filter(username=username).exists():
        return Response(
            {'error': 'Username pehle se maujood hai!'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    User.objects.create_user(username=username, password=password)
    return Response(
        {'message': 'Naya account successfully ban gaya!'},
        status=status.HTTP_201_CREATED,
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_my_bookings(request):
    bookings = Booking.objects.all()
    booking_data = [
        {
            'id': b.id,
            'customer_name': b.customer_name,
            'service_name': b.service.name,
            'date': b.booking_date,
            'time': str(b.booking_time),
        }
        for b in bookings
    ]
    return Response(booking_data)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def cancel_booking(request, booking_id):
    try:
        booking = Booking.objects.get(id=booking_id)
        booking.delete()
        return Response({'message': 'Booking successfully cancel ho gayi!'})
    except Booking.DoesNotExist:
        return Response({'error': 'Booking nahi mili.'}, status=status.HTTP_404_NOT_FOUND)


# --- NAYA MULTI-ITEM ORDER ENDPOINT ---

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_order(request):
    if not request.data.get('items'):
        return Response(
            {"error": "Cart khali hai, order place nahi ho sakta."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        with transaction.atomic():
            serializer = OrderSerializer(data=request.data, context={'request': request})
            if serializer.is_valid():
                serializer.save()
                return Response(serializer.data, status=status.HTTP_201_CREATED)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    except Exception as e:
        return Response(
            {"error": str(e)},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_my_orders(request):
    orders = Order.objects.filter(user=request.user).order_by('-created_at')
    serializer = OrderSerializer(orders, many=True)
    return Response(serializer.data)


@api_view(['PATCH', 'POST'])
@permission_classes([IsAuthenticated])
def cancel_order(request, order_id):
    try:
        order = Order.objects.get(id=order_id, user=request.user)
    except Order.DoesNotExist:
        return Response(
            {'error': 'Order nahi mila.'},
            status=status.HTTP_404_NOT_FOUND,
        )

    if order.status != 'PENDING':
        return Response(
            {'error': f'Yeh order ab cancel nahi ho sakta kyunki status {order.status} hai.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    order.status = 'CANCELLED'
    order.save()
    return Response({'message': f'Order #{order.id} successfully cancel ho gaya!'})


# 1. Check current user role (is_staff)
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def current_user_info(request):
    return Response({
        'id': request.user.id,
        'username': request.user.username,
        'is_staff': request.user.is_staff,
    })


# 2. Staff/Kitchen: Get ALL orders (latest first)
@api_view(['GET'])
@permission_classes([IsAdminUser])
def staff_all_orders(request):
    orders = Order.objects.all().order_by('-created_at')
    serializer = OrderSerializer(orders, many=True)
    return Response(serializer.data)


# 3. Staff/Kitchen: Update order status or payment status
@api_view(['PATCH'])
@permission_classes([IsAdminUser])
def staff_update_order(request, order_id):
    try:
        order = Order.objects.get(id=order_id)
    except Order.DoesNotExist:
        return Response({'error': 'Order nahi mila.'}, status=status.HTTP_404_NOT_FOUND)

    new_status = request.data.get('status')
    new_payment_status = request.data.get('payment_status')

    if new_status:
        order.status = new_status
    if new_payment_status:
        order.payment_status = new_payment_status

    order.save()
    return Response(OrderSerializer(order).data)


# 4. Staff/Kitchen: Toggle Service In-Stock / Out-of-Stock
@api_view(['PATCH'])
@permission_classes([IsAdminUser])
def toggle_service_stock(request, service_id):
    try:
        service = Service.objects.get(id=service_id)
    except Service.DoesNotExist:
        return Response({'error': 'Service nahi mili.'}, status=status.HTTP_404_NOT_FOUND)

    service.is_available = not service.is_available
    service.save()
    return Response(ServiceSerializer(service).data)


# 5. Customer: Submit Rating & Review for Delivered Order
@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def rate_order(request, order_id):
    try:
        order = Order.objects.get(id=order_id, user=request.user)
    except Order.DoesNotExist:
        return Response({'error': 'Order nahi mila.'}, status=status.HTTP_404_NOT_FOUND)

    if order.status != 'DELIVERED':
        return Response(
            {'error': 'Sirf Delivered orders ko hi rate kiya ja sakta hai.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    rating = request.data.get('rating')
    review = request.data.get('review', '')

    try:
        rating_int = int(rating)
    except (TypeError, ValueError):
        return Response(
            {'error': 'Rating 1 se 5 ke beech honi chahiye.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if not (1 <= rating_int <= 5):
        return Response(
            {'error': 'Rating 1 se 5 ke beech honi chahiye.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    order.rating = rating_int
    order.review = review
    order.save()
    return Response(OrderSerializer(order).data)


# --- CSC JAN SEWA KENDRA ENDPOINTS ---

class CSCServiceListView(generics.ListAPIView):
    queryset = CSCService.objects.filter(is_active=True)
    serializer_class = CSCServiceSerializer
    permission_classes = [AllowAny]


class CSCDocumentRequestCreateView(generics.CreateAPIView):
    queryset = CSCDocumentRequest.objects.all()
    serializer_class = CSCDocumentRequestSerializer
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]


@api_view(['GET'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser])
def track_csc_requests(request):
    mobile = (request.query_params.get('mobile_number') or '').strip()
    queryset = CSCDocumentRequest.objects.all().order_by('-created_at')
    if mobile:
        queryset = queryset.filter(mobile_number=mobile)
    serializer = CSCDocumentRequestSerializer(queryset, many=True, context={'request': request})
    return Response(serializer.data)
