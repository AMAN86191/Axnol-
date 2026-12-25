import React, {useState} from 'react';
import {KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, View} from 'react-native';
import {RouteProp, useNavigation, useRoute} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {MapPin, Phone, Tag} from 'lucide-react-native';
import CommonHeader from '../../components/ui/CommonHeader';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import {toast} from '../../components/ui/ToastProvider';
import {createAddress, DeliveryAddress, DeliveryAddressPayload, updateAddress} from '../../api/AddressProvider';
import {ProfileStackParamList} from '../../navigation/types';
import {colors, radius, scale, spacing} from '../../theme';
import BrandFooter from '../../components/ui/BrandFooter';

type AddressFormRoute = RouteProp<ProfileStackParamList, 'AddressForm'>;
const emptyForm: DeliveryAddressPayload = {label:'',phone:'',address:'',city:'',state:'',pincode:'',is_default:false};

const AddressFormScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const route = useRoute<AddressFormRoute>();
  const existing = route.params?.address as DeliveryAddress | undefined;
  const [form, setForm] = useState<DeliveryAddressPayload>(existing ? {...existing} : emptyForm);
  const [saving, setSaving] = useState(false);
  const set = (key: keyof DeliveryAddressPayload, value: string | boolean) => setForm(current => ({...current,[key]:value}));

  const save = async () => {
    const required: Array<keyof DeliveryAddressPayload> = ['label','phone','address','city','state','pincode'];
    if (required.some(key => !String(form[key]).trim())) {
      toast.warning('Missing details', 'Please complete every address field.');
      return;
    }
    if (!/^\d{10}$/.test(form.phone.trim())) {
      toast.warning('Check phone number', 'Enter a 10 digit phone number.');
      return;
    }
    if (!/^\d{6}$/.test(form.pincode.trim())) {
      toast.warning('Check pincode', 'Enter a 6 digit pincode.');
      return;
    }
    setSaving(true);
    try {
      const payload = {...form,label:form.label.trim(),phone:form.phone.trim(),address:form.address.trim(),city:form.city.trim(),state:form.state.trim(),pincode:form.pincode.trim()};
      if (existing) {
        await updateAddress(existing.id,payload);
        toast.success('Address updated', 'Your delivery address has been updated.');
      } else {
        await createAddress(payload);
        toast.success('Address saved', 'Your delivery address has been added.');
      }
      navigation.goBack();
    } catch (error:any) {
      toast.error(existing ? 'Could not update address' : 'Could not save address', error?.message ?? 'Please try again.');
    } finally {setSaving(false);}
  };

  return <View style={styles.container}>
    <CommonHeader title={existing ? 'Edit Address' : 'Add Address'} />
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS==='ios'?'padding':undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, {paddingBottom: insets.bottom + scale(30)}]}>
        <View style={styles.note}><MapPin size={scale(18)} color={colors.primary}/><Text style={styles.noteText}>Enter the delivery details for this location.</Text></View>
        <Input label="Address label" placeholder="e.g. Warehouse" value={form.label} onChangeText={value=>set('label',value)} leftIcon={Tag} />
        <Input label="Phone number" placeholder="10 digit phone number" value={form.phone} onChangeText={value=>set('phone',value.replace(/\D/g,'').slice(0,10))} keyboardType="phone-pad" leftIcon={Phone} />
        <Input label="Street address" placeholder="Plot, street, area" value={form.address} onChangeText={value=>set('address',value)} leftIcon={MapPin} />
        <View style={styles.twoColumns}><View style={styles.column}><Input label="City" placeholder="City" value={form.city} onChangeText={value=>set('city',value)} /></View><View style={styles.column}><Input label="State" placeholder="State" value={form.state} onChangeText={value=>set('state',value)} /></View></View>
        <Input label="Pincode" placeholder="6 digit pincode" value={form.pincode} onChangeText={value=>set('pincode',value.replace(/\D/g,'').slice(0,6))} keyboardType="number-pad" />
        <View style={styles.defaultCard}><View style={styles.defaultCopy}><Text style={styles.defaultTitle}>Set as default address</Text><Text style={styles.defaultSubtitle}>Use this location as your primary delivery address.</Text></View><Switch value={form.is_default} onValueChange={value=>set('is_default',value)} trackColor={{false:colors.border,true:colors.primary}} thumbColor="#FFFFFF" /></View>
        <Button title={existing ? 'Save changes' : 'Save address'} onPress={save} loading={saving} style={styles.saveButton} />
        <BrandFooter title={'Every detail,\nhandled with care'} />
      </ScrollView>
    </KeyboardAvoidingView>
  </View>;
};

const styles=StyleSheet.create({container:{flex:1,backgroundColor:'#F4F7FB'},flex:{flex:1},content:{padding:spacing.lg,paddingBottom:spacing.xxxl,flexGrow:1},note:{flexDirection:'row',alignItems:'center',gap:spacing.sm,backgroundColor:colors.primaryLight,padding:spacing.md,borderRadius:radius.md,marginBottom:spacing.lg},noteText:{flex:1,fontSize:scale(12),color:colors.primaryDark},twoColumns:{flexDirection:'row',gap:spacing.md},column:{flex:1},defaultCard:{flexDirection:'row',alignItems:'center',gap:spacing.md,backgroundColor:colors.surface,borderRadius:radius.md,borderWidth:1,borderColor:colors.border,padding:spacing.lg,marginTop:spacing.sm},defaultCopy:{flex:1},defaultTitle:{fontSize:scale(13),fontWeight:'700',color:colors.text},defaultSubtitle:{fontSize:scale(11),color:colors.textSecondary,marginTop:scale(4),lineHeight:scale(16)},saveButton:{marginTop:spacing.xl}});

export default AddressFormScreen;
