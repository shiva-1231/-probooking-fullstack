import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  ActivityIndicator,
  TextInput,
  Linking,
  Alert,
} from 'react-native';
import { COLORS, MERCHANT_UPI_ID, MERCHANT_NAME } from '../constants/config';
import { checkServiceability } from '../services/api';

export default function CartModal({
  visible,
  onClose,
  cart,
  cartTotal,
  onAdd,
  onRemove,
  onPlaceOrder,
  isPlacingOrder,
  pincode: externalPincode,
  setPincode: setExternalPincode,
  onPincodeVerified,
  phoneNumber,
  setPhoneNumber,
  deliveryAddress,
  setDeliveryAddress,
  instructions,
  setInstructions,
  paymentMethod,
  setPaymentMethod,
  showUpiModal,
  setShowUpiModal,
  onConfirmOnlinePayment,
}) {
  const [utrNumber, setUtrNumber] = useState('');
  const [localPincode, setLocalPincode] = useState(externalPincode || '');
  const [pincodeChecked, setPincodeChecked] = useState(false);
  const [pincodeServiceable, setPincodeServiceable] = useState(false);
  const [pincodeMessage, setPincodeMessage] = useState('');
  const [pincodeError, setPincodeError] = useState('');
  const [checkingPincode, setCheckingPincode] = useState(false);

  const pincode = externalPincode !== undefined ? externalPincode : localPincode;
  const updatePincodeState = (val) => {
    setLocalPincode(val);
    if (typeof setExternalPincode === 'function') {
      setExternalPincode(val);
    }
  };

  const hasFoodItem = cart.some((item) => item.category === 'FOOD');
  const hasElecItem = cart.some((item) => item.category === 'ELEC');
  const requiresServiceabilityCheck = hasFoodItem || hasElecItem;

  useEffect(() => {
    if (externalPincode !== undefined) {
      setLocalPincode(externalPincode);
    }
  }, [externalPincode]);

  useEffect(() => {
    setPincodeChecked(false);
    setPincodeServiceable(false);
    setPincodeMessage('');
    setPincodeError('');
    if (typeof onPincodeVerified === 'function') {
      onPincodeVerified(false);
    }
  }, [cart.length, hasFoodItem, hasElecItem]);

  const handlePincodeChange = (val) => {
    const cleaned = String(val || '').replace(/\D/g, '').slice(0, 6);
    updatePincodeState(cleaned);
    setPincodeChecked(false);
    setPincodeServiceable(false);
    setPincodeMessage('');
    setPincodeError('');
    if (typeof onPincodeVerified === 'function') {
      onPincodeVerified(false);
    }
  };

  const handleCheckPincode = async () => {
    setPincodeError('');
    setPincodeMessage('');

    if (pincode.length !== 6) {
      setPincodeChecked(true);
      setPincodeServiceable(false);
      setPincodeError('Kripya sahi 6-digit pincode darj karein.');
      if (typeof onPincodeVerified === 'function') {
        onPincodeVerified(false);
      }
      return;
    }

    if (!requiresServiceabilityCheck) {
      setPincodeChecked(true);
      setPincodeServiceable(true);
      setPincodeMessage(`Pincode ${pincode} verified.`);
      if (typeof onPincodeVerified === 'function') {
        onPincodeVerified(true);
      }
      return;
    }

    setCheckingPincode(true);
    try {
      const categoriesToCheck = [];
      if (hasFoodItem) categoriesToCheck.push('FOOD');
      if (hasElecItem) categoriesToCheck.push('ELEC');

      for (const cat of categoriesToCheck) {
        const data = await checkServiceability(pincode, cat);
        if (!data?.serviceable) {
          setPincodeChecked(true);
          setPincodeServiceable(false);
          setPincodeError(
            data?.message ||
              data?.error ||
              `${cat === 'ELEC' ? 'Electrician service' : 'Food delivery'} abhi pincode ${pincode} par available nahi hai.`
          );
          if (typeof onPincodeVerified === 'function') {
            onPincodeVerified(false);
          }
          return;
        }
      }

      setPincodeChecked(true);
      setPincodeServiceable(true);
      setPincodeMessage(
        categoriesToCheck.length > 1
          ? `Food & Electrician services available in ${pincode}.`
          : categoriesToCheck[0] === 'ELEC'
          ? `Electrician service available in ${pincode}.`
          : `Food delivery available in ${pincode}.`
      );
      if (typeof onPincodeVerified === 'function') {
        onPincodeVerified(true);
      }
    } catch (err) {
      setPincodeChecked(true);
      setPincodeServiceable(false);
      setPincodeError(
        err?.message || 'Pincode check karte waqt error aaya. Dobara try karein.'
      );
      if (typeof onPincodeVerified === 'function') {
        onPincodeVerified(false);
      }
    } finally {
      setCheckingPincode(false);
    }
  };

  const isFormUnlocked = requiresServiceabilityCheck
    ? pincode.length === 6 && pincodeChecked && pincodeServiceable
    : pincode.length === 6;

  const handleLaunchUpiApp = async () => {
    const upiUrl = `upi://pay?pa=${encodeURIComponent(MERCHANT_UPI_ID)}&pn=${encodeURIComponent(
      MERCHANT_NAME
    )}&am=${cartTotal}&cu=INR&tn=${encodeURIComponent('ProBooking Order')}`;

    try {
      const supported = await Linking.canOpenURL(upiUrl);
      if (supported) {
        await Linking.openURL(upiUrl);
      } else {
        Alert.alert(
          'UPI App Nahi Mila',
          'Is phone mein koi UPI app (GPay/PhonePe/Paytm) installed nahi hai, ya emulator par chal raha hai.'
        );
      }
    } catch (error) {
      console.error('UPI Launch Error:', error);
      Alert.alert('Error', 'UPI app open karne mein dikkat aayi.');
    }
  };

  const handleVerifyAndSubmit = () => {
    if (!utrNumber || utrNumber.trim().length < 6) {
      Alert.alert(
        'UTR / Ref ID Required',
        'Payment karne ke baad UPI Transaction / UTR ID (kam se kam 6 digits) daalein.'
      );
      return;
    }
    const cleanUtr = utrNumber.trim();
    setUtrNumber('');
    onConfirmOnlinePayment(cleanUtr);
  };

  const handleOrderPress = () => {
    if (pincode.length !== 6) {
      Alert.alert('Pincode Required', 'Sabse pehle sahi 6-digit pincode darj aur check karein.');
      return;
    }
    if (requiresServiceabilityCheck && !pincodeServiceable) {
      Alert.alert(
        'Service Not Available',
        pincodeError || `Service abhi pincode ${pincode} par available nahi hai.`
      );
      return;
    }
    onPlaceOrder();
  };

  const pincodeLabelText =
    hasFoodItem && hasElecItem
      ? '(Food & Electrician Check) *'
      : hasElecItem
      ? '(Electrician Check) *'
      : hasFoodItem
      ? '(Food Delivery Check) *'
      : '*';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '90%' }}>
          {/* Header */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
            <Text style={{ fontSize: 20, fontWeight: 'bold', color: COLORS.text }}>Your Cart 🛒</Text>
            <TouchableOpacity
              onPress={onClose}
              style={{ backgroundColor: '#F3F4F6', padding: 8, borderRadius: 20 }}
            >
              <Text style={{ fontSize: 16, fontWeight: 'bold', color: COLORS.textLight }}>✕</Text>
            </TouchableOpacity>
          </View>

          {cart.length === 0 ? (
            <View style={{ alignItems: 'center', paddingVertical: 40 }}>
              <Text style={{ fontSize: 16, color: COLORS.textLight }}>Your cart is empty!</Text>
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Cart Items List */}
              {cart.map((item) => (
                <View
                  key={item.id}
                  style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: 'bold', color: COLORS.text }}>{item.name}</Text>
                    <Text style={{ fontSize: 13, color: COLORS.textLight, marginTop: 2 }}>₹{item.price} each</Text>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#F3F4F6', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 4 }}>
                    <TouchableOpacity
                      onPress={() => onRemove(item.id)}
                      style={{ backgroundColor: COLORS.primary, width: 26, height: 26, borderRadius: 13, justifyContent: 'center', alignItems: 'center' }}
                    >
                      <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 16 }}>-</Text>
                    </TouchableOpacity>

                    <Text style={{ marginHorizontal: 12, fontWeight: 'bold', fontSize: 14, color: COLORS.text }}>{item.quantity}</Text>

                    <TouchableOpacity
                      onPress={() => onAdd(item)}
                      style={{ backgroundColor: COLORS.primary, width: 26, height: 26, borderRadius: 13, justifyContent: 'center', alignItems: 'center' }}
                    >
                      <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 16 }}>+</Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={{ width: 65, textAlign: 'right', fontWeight: 'bold', fontSize: 15, color: COLORS.text }}>
                    ₹{item.price * item.quantity}
                  </Text>
                </View>
              ))}

              {/* Bill Summary */}
              <View style={{ marginTop: 15, backgroundColor: '#F8FAFC', padding: 15, borderRadius: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text style={{ color: COLORS.textLight }}>Items Subtotal</Text>
                  <Text style={{ fontWeight: 'bold', color: COLORS.text }}>₹{cartTotal}</Text>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text style={{ color: COLORS.textLight }}>Delivery / Visit Fee</Text>
                  <Text style={{ fontWeight: 'bold', color: COLORS.success }}>FREE</Text>
                </View>
                <View style={{ height: 1, backgroundColor: '#E2E8F0', marginVertical: 8 }} />
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 16, fontWeight: 'bold', color: COLORS.text }}>Total Amount</Text>
                  <Text style={{ fontSize: 18, fontWeight: 'bold', color: COLORS.primary }}>₹{cartTotal}</Text>
                </View>
              </View>

              {/* Step 1: Pincode First */}
              <View style={{ marginTop: 18 }}>
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: COLORS.text, marginBottom: 8 }}>
                  📍 1. Pincode {pincodeLabelText}
                </Text>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <TextInput
                    placeholder="6-digit Pincode"
                    value={pincode}
                    onChangeText={handlePincodeChange}
                    keyboardType="number-pad"
                    maxLength={6}
                    style={{
                      flex: 1,
                      backgroundColor: '#F3F4F6',
                      padding: 12,
                      borderRadius: 10,
                      fontSize: 15,
                      fontWeight: 'bold',
                      letterSpacing: 1,
                    }}
                  />
                  <TouchableOpacity
                    onPress={handleCheckPincode}
                    disabled={checkingPincode}
                    style={{
                      backgroundColor: COLORS.primary,
                      paddingHorizontal: 16,
                      paddingVertical: 13,
                      borderRadius: 10,
                      justifyContent: 'center',
                      alignItems: 'center',
                    }}
                  >
                    {checkingPincode ? (
                      <ActivityIndicator color="white" size="small" />
                    ) : (
                      <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14 }}>Check</Text>
                    )}
                  </TouchableOpacity>
                </View>

                {pincodeError ? (
                  <Text style={{ color: COLORS.danger || '#DC2626', fontSize: 12, fontWeight: '600', marginTop: 6 }}>
                    {pincodeError}
                  </Text>
                ) : null}

                {pincodeMessage && pincodeServiceable ? (
                  <Text style={{ color: COLORS.success || '#15803D', fontSize: 12, fontWeight: '700', marginTop: 6 }}>
                    ✅ {pincodeMessage}
                  </Text>
                ) : null}
              </View>

              {/* Remaining Form Fields Unlocked Only After Pincode Verification */}
              {isFormUnlocked && (
                <>
                  <View style={{ marginTop: 18 }}>
                    <Text style={{ fontSize: 16, fontWeight: 'bold', color: COLORS.text, marginBottom: 10 }}>
                      2. Delivery / Service Details
                    </Text>

                    <TextInput
                      placeholder="Mobile Number (10 digits) *"
                      value={phoneNumber}
                      onChangeText={setPhoneNumber}
                      keyboardType="phone-pad"
                      maxLength={10}
                      style={{ backgroundColor: '#F3F4F6', padding: 12, borderRadius: 10, marginBottom: 10, fontSize: 14 }}
                    />

                    <TextInput
                      placeholder="Complete Address / House No. / Landmark *"
                      value={deliveryAddress}
                      onChangeText={setDeliveryAddress}
                      multiline
                      numberOfLines={2}
                      style={{ backgroundColor: '#F3F4F6', padding: 12, borderRadius: 10, marginBottom: 10, fontSize: 14, textAlignVertical: 'top' }}
                    />

                    <TextInput
                      placeholder="Special Instructions / Preferred Time (Optional)"
                      value={instructions}
                      onChangeText={setInstructions}
                      style={{ backgroundColor: '#F3F4F6', padding: 12, borderRadius: 10, fontSize: 14 }}
                    />
                  </View>

                  {/* Payment Method Selector */}
                  <View style={{ marginTop: 18 }}>
                    <Text style={{ fontSize: 16, fontWeight: 'bold', color: COLORS.text, marginBottom: 10 }}>
                      💰 Select Payment Method
                    </Text>

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
                      <TouchableOpacity
                        onPress={() => setPaymentMethod('COD')}
                        style={{
                          flex: 1,
                          padding: 12,
                          borderRadius: 12,
                          borderWidth: 2,
                          borderColor: paymentMethod === 'COD' ? COLORS.primary : '#E5E7EB',
                          backgroundColor: paymentMethod === 'COD' ? '#EEF2FF' : 'white',
                          alignItems: 'center',
                        }}
                      >
                        <Text style={{ fontSize: 22, marginBottom: 4 }}>💵</Text>
                        <Text style={{ fontWeight: 'bold', fontSize: 13, color: paymentMethod === 'COD' ? COLORS.primary : COLORS.text }}>
                          Cash on Delivery
                        </Text>
                        <Text style={{ fontSize: 11, color: COLORS.textLight, marginTop: 2 }}>Pay at doorstep</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => setPaymentMethod('ONLINE')}
                        style={{
                          flex: 1,
                          padding: 12,
                          borderRadius: 12,
                          borderWidth: 2,
                          borderColor: paymentMethod === 'ONLINE' ? COLORS.primary : '#E5E7EB',
                          backgroundColor: paymentMethod === 'ONLINE' ? '#EEF2FF' : 'white',
                          alignItems: 'center',
                        }}
                      >
                        <Text style={{ fontSize: 22, marginBottom: 4 }}>💳</Text>
                        <Text style={{ fontWeight: 'bold', fontSize: 13, color: paymentMethod === 'ONLINE' ? COLORS.primary : COLORS.text }}>
                          Online / UPI
                        </Text>
                        <Text style={{ fontSize: 11, color: COLORS.textLight, marginTop: 2 }}>GPay, PhonePe, UPI</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Checkout Button */}
                  <TouchableOpacity
                    onPress={handleOrderPress}
                    disabled={isPlacingOrder}
                    style={{
                      backgroundColor: isPlacingOrder ? COLORS.textLight : COLORS.primary,
                      paddingVertical: 14,
                      borderRadius: 12,
                      alignItems: 'center',
                      marginTop: 20,
                      marginBottom: 15,
                    }}
                  >
                    {isPlacingOrder ? (
                      <ActivityIndicator color="white" />
                    ) : (
                      <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 16 }}>
                        {paymentMethod === 'ONLINE'
                          ? `Proceed to Pay ₹${cartTotal} 💳`
                          : `Confirm & Place Order (₹${cartTotal})`}
                      </Text>
                    )}
                  </TouchableOpacity>
                </>
              )}
            </ScrollView>
          )}
        </View>
      </View>

      {/* REAL UPI DEEP LINK + UTR VERIFICATION MODAL */}
      <Modal
        visible={showUpiModal}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setShowUpiModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <View style={{ backgroundColor: 'white', width: '100%', borderRadius: 20, padding: 24, alignItems: 'center' }}>
            <Text style={{ fontSize: 13, fontWeight: 'bold', color: COLORS.primary, letterSpacing: 1 }}>
              DIRECT UPI PAYMENT
            </Text>
            <Text style={{ fontSize: 32, fontWeight: '900', color: COLORS.text, marginVertical: 8 }}>
              ₹{cartTotal}
            </Text>
            <Text style={{ fontSize: 13, color: COLORS.textLight, textAlign: 'center', marginBottom: 16 }}>
              Pay to: {MERCHANT_UPI_ID}
            </Text>

            <TouchableOpacity
              onPress={handleLaunchUpiApp}
              style={{
                backgroundColor: '#EEF2FF',
                borderWidth: 1.5,
                borderColor: COLORS.primary,
                width: '100%',
                paddingVertical: 13,
                borderRadius: 12,
                alignItems: 'center',
                marginBottom: 16,
              }}
            >
              <Text style={{ color: COLORS.primary, fontWeight: 'bold', fontSize: 15 }}>
                📲 1. Open GPay / PhonePe / Paytm
              </Text>
            </TouchableOpacity>

            <Text style={{ alignSelf: 'flex-start', fontSize: 12, fontWeight: 'bold', color: COLORS.text, marginBottom: 6 }}>
              2. Payment ke baad UPI Ref / UTR Number daalein:
            </Text>
            <TextInput
              placeholder="Enter 12-digit UTR / Ref ID"
              value={utrNumber}
              onChangeText={setUtrNumber}
              keyboardType="number-pad"
              style={{
                width: '100%',
                backgroundColor: '#F3F4F6',
                padding: 12,
                borderRadius: 10,
                fontSize: 14,
                marginBottom: 14,
              }}
            />

            <View style={{ flexDirection: 'row', gap: 10, width: '100%' }}>
              <TouchableOpacity
                onPress={() => setShowUpiModal(false)}
                style={{
                  flex: 1,
                  backgroundColor: '#F3F4F6',
                  paddingVertical: 12,
                  borderRadius: 10,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: COLORS.textLight, fontWeight: 'bold' }}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleVerifyAndSubmit}
                style={{
                  flex: 1,
                  backgroundColor: COLORS.success || '#16A34A',
                  paddingVertical: 12,
                  borderRadius: 10,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: 'white', fontWeight: 'bold' }}>Confirm Payment</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </Modal>
  );
}
