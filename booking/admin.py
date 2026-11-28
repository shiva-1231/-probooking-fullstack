from django.contrib import admin
from django.utils.html import format_html
from .models import (
    Service,
    Booking,
    Order,
    OrderItem,
    CSCDocumentRequest,
    CSCService,
    ServiceArea,
)


@admin.register(ServiceArea)
class ServiceAreaAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'name',
        'city',
        'pincode',
        'is_active',
        'allow_food',
        'allow_electrician',
        'allow_csc',
    )
    list_filter = ('is_active', 'allow_food', 'allow_electrician', 'allow_csc', 'city')
    search_fields = ('name', 'city', 'pincode')
    list_editable = ('is_active', 'allow_food', 'allow_electrician', 'allow_csc')


@admin.register(Service)
class ServiceAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'category', 'price', 'is_available')
    list_filter = ('category', 'is_available')
    search_fields = ('name',)
    list_editable = ('price', 'is_available')


@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = ('id', 'customer_name', 'service', 'booking_date', 'booking_time')
    list_filter = ('booking_date', 'service__category')
    search_fields = ('customer_name', 'service__name')


# --- MASTER-DETAIL ORDER ADMIN SETUP ---

class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ('service', 'quantity', 'price')
    can_delete = False


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'user',
        'phone_number',
        'pincode',
        'total_amount',
        'payment_method',
        'payment_status',
        'status',
        'created_at',
    )
    list_filter = ('status', 'payment_method', 'payment_status', 'created_at')
    search_fields = ('id', 'user__username', 'phone_number', 'pincode', 'delivery_address')
    list_editable = ('status', 'payment_status')
    readonly_fields = ('user', 'total_amount', 'created_at')
    inlines = [OrderItemInline]

    fieldsets = (
        ('Order & Payment Summary', {
            'fields': ('user', 'status', 'total_amount', 'payment_method', 'payment_status', 'created_at')
        }),
        ('Delivery & Customer Contact', {
            'fields': ('phone_number', 'delivery_address', 'instructions', 'pincode')
        }),
    )


admin.site.site_header = "ProBooking Operations Dashboard"
admin.site.site_title = "ProBooking Admin"
admin.site.index_title = "Hotel, Food & Electrician Management"
admin.site.register(CSCService)


@admin.register(CSCDocumentRequest)
class CSCDocumentRequestAdmin(admin.ModelAdmin):
    list_display = ['full_name', 'mobile_number', 'selected_service', 'status', 'is_completed']
    readonly_fields = ['selected_service', 'is_completed', 'document_link']
    exclude = ['document_file']

    @admin.display(description='Customer Document')
    def document_link(self, obj):
        if obj.document_file and obj.document_file.url:
            return format_html(
                '<a href="{}" target="_blank">Open / Download Document</a>',
                obj.document_file.url,
            )
        return 'No file uploaded'

    def save_model(self, request, obj, form, change):
        obj.is_completed = str(obj.status).lower() == 'completed'
        super().save_model(request, obj, form, change)