/**
 * Appointment inputs that match the web (ScheduleAppointmentPanel): title, client name,
 * duration, appointment type, location, phone and email. Used by the create and edit screens.
 */
import SelectFilterModal from "@/src/components/shared/modal/SelectFilterModal";
import { Styles } from "@/src/constants/styles";
import { Colors } from "@/src/constants/theme";
import { useTheme } from "@/src/context/ThemeContext";
import { tl } from "@/src/i18n";
import { scale, spacing } from "@/src/utils/random";
import { ChevronDown } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, TextInput, View } from "react-native";

export const DURATION_OPTIONS = ["30min", "1hr", "1.5hr", "2hr", "2.5hr", "3hr"];
export const APPOINTMENT_TYPES = [
  "Design Review",
  "Fitting Session",
  "Design Consultation",
  "Measurement Session",
  "Final Fitting",
  "Delivery",
];
export const LOCATION_OPTIONS = ["Shop", "Client Location", "Video Call"];

/** "1.5hr" / "30min" / 2 → hours as a number (older mobile records saved a number of hours) */
export const durationHours = (d: unknown): number => {
  if (typeof d === "number") return d > 0 ? d : 1;
  const s = String(d ?? "").trim().toLowerCase();
  const n = parseFloat(s);
  if (!Number.isFinite(n) || n <= 0) return 1;
  return s.includes("min") ? n / 60 : n;
};

/** Shows a duration the way the web saves it ("1.5hr"); older numbers become "2hr" */
export const durationLabel = (d: unknown): string =>
  typeof d === "number" || /^\d+(\.\d+)?$/.test(String(d ?? "").trim()) ? `${Number(d) || 1}hr` : String(d || "1hr");

/** 12-hour time like the web ("10:30 AM") from a date */
export const webTime = (date: Date | string): string => {
  const d = new Date(date);
  if (isNaN(d.getTime())) return "";
  let h = d.getHours();
  const m = d.getMinutes();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, "0")} ${ampm}`;
};

export type AppointmentWebValues = {
  title: string;
  clientName: string;
  duration: string;
  appointmentType: string;
  location: string;
  phone: string;
  email: string;
};

type Props = {
  values: AppointmentWebValues;
  onChange: (field: keyof AppointmentWebValues, value: string) => void;
  errors?: { title?: string; clientName?: string };
  /** "top" = title and client name, "details" = duration, type, location, phone and email */
  part: "top" | "details";
};

type Picker = "duration" | "appointmentType" | "location" | null;

const AppointmentWebFields = ({ values, onChange, errors = {}, part }: Props) => {
  const { t: tx } = useTranslation();
  const { isDark } = useTheme();
  const [picker, setPicker] = useState<Picker>(null);

  const labelColor = isDark ? "rgba(160,160,160,1)" : "#4A5565";
  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "white";
  const inputBorder = isDark ? "rgba(255,255,255,0.1)" : Colors.inputBorder;
  const inputTextColor = isDark ? Colors.text.white : Colors.black;
  const placeholderColor = isDark ? "rgba(100,100,100,1)" : Colors.grayText;
  const activeColor = isDark ? Colors.text.white : "rgba(10, 10, 10, 1)";
  const chevronColor = isDark ? "rgba(160,160,160,1)" : Colors.grey;
  const inputStyle = [
    Styles.input,
    { paddingVertical: 0, paddingHorizontal: spacing(16), backgroundColor: inputBg, borderColor: inputBorder, color: inputTextColor },
  ];
  const dropStyle = [
    Styles.input,
    { flexDirection: "row" as const, justifyContent: "space-between" as const, alignItems: "center" as const, paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder },
  ];
  const errorStyle = { ...Styles.reg12, color: "red", marginTop: 4 };
  const red = { color: "rgba(251, 44, 54, 1)" };

  const dropdown = (field: Exclude<Picker, null>, label: string) => (
    <View style={[Styles.inputContainer, { flex: 1 }]}>
      <Text style={[Styles.label, { color: labelColor }]}>{label}</Text>
      <Pressable style={dropStyle} onPress={() => setPicker(field)}>
        <Text style={[Styles.reg16, { color: activeColor }]} numberOfLines={1}>{tl(values[field])}</Text>
        <ChevronDown size={scale(20)} color={chevronColor} />
      </Pressable>
    </View>
  );

  if (part === "top") {
    return (
      <>
        <View style={Styles.inputContainer}>
          <Text style={[Styles.label, { color: labelColor }]}>
            {tx("auto.appointmentTitle_b4d3")}<Text style={red}> *</Text>
          </Text>
          <TextInput
            value={values.title}
            onChangeText={(t) => onChange("title", t)}
            placeholder={tx("auto.eGFittingSessionDesign_e8f2")}
            placeholderTextColor={placeholderColor}
            style={inputStyle}
          />
          {errors.title ? <Text style={errorStyle}>{errors.title}</Text> : null}
        </View>
        <View style={Styles.inputContainer}>
          <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.clientName_130c")}</Text>
          <TextInput
            value={values.clientName}
            onChangeText={(t) => onChange("clientName", t)}
            placeholder={tx("auto.aishaLawal_79c3")}
            placeholderTextColor={placeholderColor}
            style={inputStyle}
          />
          {errors.clientName ? <Text style={errorStyle}>{errors.clientName}</Text> : null}
        </View>
      </>
    );
  }

  const options =
    picker === "duration" ? DURATION_OPTIONS : picker === "appointmentType" ? APPOINTMENT_TYPES : LOCATION_OPTIONS;

  return (
    <>
      <View style={{ flexDirection: "row", gap: spacing(12) }}>
        {dropdown("duration", tx("auto.duration_1370"))}
        {dropdown("appointmentType", tx("auto.appointmentType_d60f"))}
      </View>
      {dropdown("location", tx("auto.location_d219"))}

      <View style={Styles.inputContainer}>
        <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.phoneOptional_93d2")}</Text>
        <TextInput
          value={values.phone}
          onChangeText={(t) => onChange("phone", t)}
          placeholder="+234 800 000 0000"
          placeholderTextColor={placeholderColor}
          keyboardType="phone-pad"
          style={inputStyle}
        />
      </View>
      <View style={Styles.inputContainer}>
        <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.emailOptional_96d4")}</Text>
        <TextInput
          value={values.email}
          onChangeText={(t) => onChange("email", t)}
          placeholder="aisha.lawal@example.com"
          placeholderTextColor={placeholderColor}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          style={inputStyle}
        />
      </View>

      {picker && (
        <SelectFilterModal
          data={options.map((o) => ({ label: o, value: o }))}
          visible={!!picker}
          handleOption={(option) => onChange(picker, option)}
          selected={values[picker]}
          onClose={() => setPicker(null)}
        />
      )}
    </>
  );
};

export default AppointmentWebFields;
