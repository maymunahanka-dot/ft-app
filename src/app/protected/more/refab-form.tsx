import { HapticTab } from "@/src/components/haptic-tab";
import { Styles } from "@/src/constants/styles";
import { Colors } from "@/src/constants/theme";
import { useTheme } from "@/src/context/ThemeContext";
import { tl } from "@/src/i18n";
import { apiFetch } from "@/src/lib/apiClient";
import { useUserStore } from "@/src/stores/userSlice";
import { resolveImageUrl } from "@/src/utils/uploadImage";
import { scale, scaleFontSize, spacing } from "@/src/utils/random";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ChevronLeft, ImagePlus, X } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { RefabListing } from "./refab";

/**
 * Post or edit a Fashion Refab listing. New photos are uploaded to Cloudinary, then the listing
 * is saved through the backend (/api/refab). Same rules as the website's form.
 */

const FABRICS = ["Ankara", "Lace", "Cotton", "Aso-oke", "Silk", "Denim", "Chiffon", "Adire", "Other"];
const CITIES = ["Lagos", "Abuja", "Kano", "Ibadan", "Port Harcourt", "Enugu", "Other"];
const MAX_PHOTOS = 8;

type Photo = { uri: string; uploaded: boolean };

const RefabFormScreen = () => {
  const { isDark } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const user = useUserStore((st) => st.user);
  const editMode = Boolean(id);

  const [loading, setLoading] = useState(editMode);
  const [saving, setSaving] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [form, setForm] = useState({
    title: "",
    fabric: "Ankara",
    quantity: "",
    colours: "",
    price: "",
    isFree: false,
    city: "Lagos",
    area: "",
    phone: String(user?.phoneNumber ?? user?.phone ?? ""),
    pickupOnly: false,
    description: "",
  });

  const c = {
    bg: isDark ? "#0f0f0f" : "white",
    text: isDark ? Colors.text.white : Colors.text.black,
    sub: isDark ? "rgba(160,160,160,1)" : "#4A5565",
    input: isDark ? "rgba(255,255,255,0.06)" : "white",
    border: isDark ? "rgba(255,255,255,0.1)" : Colors.inputBorder,
    placeholder: isDark ? "rgba(100,100,100,1)" : Colors.grayText,
    chipOn: isDark ? "rgba(22,152,141,0.15)" : Colors.plight,
  };

  // Editing: load the listing
  useEffect(() => {
    if (!editMode) return;
    apiFetch<{ data: RefabListing[] }>("/refab/mine")
      .then((res) => {
        const l = (res.data ?? []).find((r) => r.id === id);
        if (!l) throw new Error(tl("Listing not found"));
        setForm({
          title: l.title,
          fabric: l.fabric,
          quantity: l.quantity,
          colours: (l.colours || []).join(", "),
          price: l.price ? String(l.price) : "",
          isFree: l.price === 0,
          city: l.city,
          area: l.area,
          phone: l.phone,
          pickupOnly: l.pickupOnly,
          description: l.description || "",
        });
        setPhotos((l.images || []).map((uri) => ({ uri, uploaded: true })));
      })
      .catch((e) => Alert.alert(tl("Fashion Refab"), e?.message || tl("Couldn't load the listing."), [{ text: "OK", onPress: () => router.back() }]))
      .finally(() => setLoading(false));
  }, [editMode, id]);

  const set = (field: keyof typeof form, value: any) => {
    setForm((f) => ({ ...f, [field]: value }));
    if (errors[field]) setErrors((e) => ({ ...e, [field]: "" }));
  };

  const pickPhotos = async () => {
    const room = MAX_PHOTOS - photos.length;
    if (room <= 0) return;
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: true, selectionLimit: room, quality: 0.75 });
    if (res.canceled) return;
    setPhotos((p) => [...p, ...res.assets.slice(0, room).map((a) => ({ uri: a.uri, uploaded: false }))]);
    if (errors.photos) setErrors((e) => ({ ...e, photos: "" }));
  };
  const makeCover = (i: number) => setPhotos((p) => [p[i], ...p.filter((_, j) => j !== i)]);
  const removePhoto = (i: number) => setPhotos((p) => p.filter((_, j) => j !== i));

  const validate = () => {
    const e: Record<string, string> = {};
    if (!photos.length) e.photos = tl("Add at least one photo");
    if (!form.title.trim()) e.title = tl("Give your listing a title");
    if (!form.quantity.trim()) e.quantity = tl("Say how much you have");
    if (!form.isFree && !(Number(form.price) > 0)) e.price = tl("Enter a price or mark it as free");
    if (!form.area.trim()) e.area = tl("Add your area so buyers know where to pick up");
    if (!form.phone.trim()) e.phone = tl("Add a phone number buyers can reach");
    setErrors(e);
    return !Object.keys(e).length;
  };

  const save = async () => {
    if (saving || !validate()) return;
    try {
      // 1. Upload new photos in order (the first is the cover)
      const toUpload = photos.filter((p) => !p.uploaded).length;
      const images: string[] = [];
      let done = 0;
      for (const p of photos) {
        if (p.uploaded) {
          images.push(p.uri);
          continue;
        }
        done += 1;
        setSaving(`${tl("Uploading photo")} ${done}/${toUpload}…`);
        const url = await resolveImageUrl(p.uri, "refab");
        if (!url) throw new Error(tl("Image upload failed"));
        images.push(url);
      }
      // 2. Save
      setSaving(tl("Saving…"));
      const body = JSON.stringify({
        title: form.title.trim(),
        fabric: form.fabric,
        quantity: form.quantity.trim(),
        colours: form.colours.split(",").map((x) => x.trim()).filter(Boolean),
        price: form.isFree ? 0 : Number(form.price),
        city: form.city,
        area: form.area.trim(),
        phone: form.phone.trim(),
        pickupOnly: form.pickupOnly,
        description: form.description.trim(),
        images,
      });
      if (editMode) await apiFetch(`/refab/${id}`, { method: "PUT", body });
      else await apiFetch("/refab", { method: "POST", body });
      router.back();
    } catch (e: any) {
      Alert.alert(tl("Fashion Refab"), e?.message || tl("Could not save the listing. Please try again."));
    } finally {
      setSaving("");
    }
  };

  const inputStyle = [s.input, { backgroundColor: c.input, borderColor: c.border, color: c.text }];
  const Err = ({ k }: { k: string }) => (errors[k] ? <Text style={s.err}>{errors[k]}</Text> : null);
  const Label = ({ text }: { text: string }) => <Text style={[Styles.label, { color: c.sub }]}>{tl(text)}</Text>;
  const Chips = ({ options, value, onPick }: { options: string[]; value: string; onPick: (v: string) => void }) => (
    <View style={s.chips}>
      {options.map((o) => {
        const on = o === value;
        return (
          <Pressable key={o} onPress={() => onPick(o)} style={[s.chip, { borderColor: on ? Colors.primary : c.border, backgroundColor: on ? c.chipOn : c.input }]}>
            <Text style={[s.chipText, { color: on ? Colors.primary : c.text }]}>{tl(o)}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["top"]}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <View style={s.header}>
        <HapticTab style={s.back} onPress={() => router.back()}>
          <ChevronLeft size={scale(20)} color={c.sub} strokeWidth={1.5} />
        </HapticTab>
        <Text style={[s.reg24, { color: c.text }]}>{tl(editMode ? "Edit listing" : "New Fashion Refab listing")}</Text>
      </View>

      {loading ? (
        <View style={s.center}>
          <ActivityIndicator color={Colors.primary} />
        </View>
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: spacing(40), gap: spacing(18) }} keyboardShouldPersistTaps="handled">
            {/* Photos */}
            <View style={{ gap: spacing(8) }}>
              <Label text={`Photos (${photos.length}/${MAX_PHOTOS})`} />
              <View style={s.photos}>
                {photos.map((p, i) => (
                  <View key={`${p.uri}-${i}`} style={s.photoBox}>
                    <Image source={{ uri: p.uri }} style={s.photo} contentFit="cover" />
                    {i === 0 ? (
                      <Text style={s.cover}>{tl("Cover")}</Text>
                    ) : (
                      <Pressable onPress={() => makeCover(i)} style={s.coverBtn} hitSlop={6}>
                        <Text style={s.coverBtnText}>{tl("Make cover")}</Text>
                      </Pressable>
                    )}
                    <Pressable onPress={() => removePhoto(i)} style={s.remove} hitSlop={8}>
                      <X size={scale(12)} color="white" />
                    </Pressable>
                  </View>
                ))}
                {photos.length < MAX_PHOTOS && (
                  <Pressable onPress={pickPhotos} style={[s.photoBox, s.addPhoto, { borderColor: c.border }]}>
                    <ImagePlus size={scale(22)} color={c.sub} />
                    <Text style={[s.small, { color: c.sub }]}>{tl("Add")}</Text>
                  </Pressable>
                )}
              </View>
              <Text style={[s.small, { color: c.sub }]}>{tl("Show the whole pile and a few close-ups. Clear, daylight photos sell faster.")}</Text>
              <Err k="photos" />
            </View>

            <View style={{ gap: spacing(8) }}>
              <Label text="Title" />
              <TextInput value={form.title} onChangeText={(v) => set("title", v)} maxLength={80} placeholder={tl("e.g. Mixed Ankara offcuts, bright prints")} placeholderTextColor={c.placeholder} style={inputStyle} />
              <Err k="title" />
            </View>

            <View style={{ gap: spacing(8) }}>
              <Label text="Fabric type" />
              <Chips options={FABRICS} value={form.fabric} onPick={(v) => set("fabric", v)} />
            </View>

            <View style={{ gap: spacing(8) }}>
              <Label text="Quantity" />
              <TextInput value={form.quantity} onChangeText={(v) => set("quantity", v)} maxLength={60} placeholder={tl("e.g. 2 bags, 40 pieces")} placeholderTextColor={c.placeholder} style={inputStyle} />
              <Err k="quantity" />
            </View>

            <View style={{ gap: spacing(8) }}>
              <Label text="Colours" />
              <TextInput value={form.colours} onChangeText={(v) => set("colours", v)} placeholder={tl("e.g. Orange, Blue, Gold")} placeholderTextColor={c.placeholder} style={inputStyle} />
            </View>

            <View style={{ gap: spacing(8) }}>
              <View style={s.rowBetween}>
                <Label text="Price (₦)" />
                <View style={s.switchRow}>
                  <Text style={[s.small, { color: c.text }]}>{tl("Give away for free")}</Text>
                  <Switch value={form.isFree} onValueChange={(v) => set("isFree", v)} trackColor={{ true: Colors.primary }} />
                </View>
              </View>
              {form.isFree ? (
                <Text style={[s.note, { color: Colors.primary, backgroundColor: c.chipOn }]}>{tl("Listed as Free. Great for schools, students and craft clubs.")}</Text>
              ) : (
                <TextInput value={form.price} onChangeText={(v) => set("price", v.replace(/[^0-9]/g, ""))} keyboardType="number-pad" placeholder="₦0" placeholderTextColor={c.placeholder} style={inputStyle} />
              )}
              <Err k="price" />
            </View>

            <View style={{ gap: spacing(8) }}>
              <Label text="City" />
              <Chips options={CITIES} value={form.city} onPick={(v) => set("city", v)} />
            </View>

            <View style={{ gap: spacing(8) }}>
              <Label text="Area" />
              <TextInput value={form.area} onChangeText={(v) => set("area", v)} maxLength={60} placeholder={tl("e.g. Yaba")} placeholderTextColor={c.placeholder} style={inputStyle} />
              <Err k="area" />
            </View>

            <View style={{ gap: spacing(8) }}>
              <Label text="Contact phone (WhatsApp)" />
              <TextInput value={form.phone} onChangeText={(v) => set("phone", v)} keyboardType="phone-pad" maxLength={30} placeholder="+234 801 234 5678" placeholderTextColor={c.placeholder} style={inputStyle} />
              <Err k="phone" />
              <View style={s.switchRow}>
                <Switch value={form.pickupOnly} onValueChange={(v) => set("pickupOnly", v)} trackColor={{ true: Colors.primary }} />
                <Text style={[s.small, { color: c.text }]}>{tl("Pick-up only (no delivery)")}</Text>
              </View>
            </View>

            <View style={{ gap: spacing(8) }}>
              <Label text="Description" />
              <TextInput
                value={form.description}
                onChangeText={(v) => set("description", v)}
                maxLength={1500}
                multiline
                placeholder={tl("Size of the pieces, condition, what they're good for...")}
                placeholderTextColor={c.placeholder}
                style={[...inputStyle, { height: 110, textAlignVertical: "top", paddingTop: spacing(12) }]}
              />
            </View>

            <Text style={[s.small, { color: c.sub }]}>{tl("Your listing shows on the public Fashion Refab page. Buyers contact you directly.")}</Text>

            <Pressable onPress={save} disabled={!!saving} style={[s.btn, saving ? { opacity: 0.7 } : null]}>
              {saving ? <ActivityIndicator color="white" /> : null}
              <Text style={s.btnText}>{saving || tl(editMode ? "Save changes" : "Post listing")}</Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
};

export default RefabFormScreen;

const s = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: spacing(8), paddingHorizontal: 16, paddingVertical: spacing(6) },
  back: { width: 32, aspectRatio: 1, justifyContent: "center", alignItems: "center" },
  reg24: { fontFamily: "regular", fontSize: scaleFontSize(22), lineHeight: 30, flexShrink: 1 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  small: { fontFamily: "regular", fontSize: scaleFontSize(12.5), lineHeight: 18 },
  err: { fontFamily: "regular", fontSize: scaleFontSize(12), color: "red" },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: spacing(14), height: 48, fontFamily: "regular", fontSize: scaleFontSize(14) },
  photos: { flexDirection: "row", flexWrap: "wrap", gap: spacing(8) },
  photoBox: { width: "23%", aspectRatio: 1, borderRadius: 10, overflow: "hidden" },
  photo: { width: "100%", height: "100%" },
  addPhoto: { borderWidth: 1.5, borderStyle: "dashed", alignItems: "center", justifyContent: "center", gap: 2 },
  cover: { position: "absolute", left: 4, bottom: 4, color: "white", backgroundColor: "rgba(0,0,0,0.6)", fontFamily: "semibold", fontSize: scaleFontSize(10), paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: "hidden" },
  coverBtn: { position: "absolute", left: 4, bottom: 4, backgroundColor: "rgba(0,0,0,0.6)", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  coverBtnText: { color: "white", fontFamily: "medium", fontSize: scaleFontSize(9.5) },
  remove: { position: "absolute", top: 4, right: 4, width: 20, height: 20, borderRadius: 10, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing(8) },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: spacing(12), paddingVertical: spacing(7) },
  chipText: { fontFamily: "medium", fontSize: scaleFontSize(13) },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  switchRow: { flexDirection: "row", alignItems: "center", gap: spacing(8) },
  note: { fontFamily: "regular", fontSize: scaleFontSize(13), padding: spacing(12), borderRadius: 10, overflow: "hidden" },
  btn: { flexDirection: "row", gap: spacing(8), alignItems: "center", justifyContent: "center", backgroundColor: Colors.primary, borderRadius: 12, paddingVertical: spacing(15) },
  btnText: { color: "white", fontFamily: "semibold", fontSize: scaleFontSize(15) },
});
