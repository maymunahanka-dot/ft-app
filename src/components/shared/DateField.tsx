/**
 * A date box that works everywhere: on phones it opens a date picker with Confirm/Cancel
 * (react-native-date-picker); on web it is a normal browser date input.
 * `value` and `onChange` use "YYYY-MM-DD".
 */
import { Styles } from "@/src/constants/styles";
import { GetDetailedDate, scale, spacing } from "@/src/utils/random";
import { Calendar } from "lucide-react-native";
import { createElement, useState } from "react";
import { Platform, Pressable, Text } from "react-native";

// Only load the phone picker on phones (it has no web version)
// eslint-disable-next-line @typescript-eslint/no-require-imports
const DatePicker: any = Platform.OS === "web" ? null : require("react-native-date-picker").default;

type Props = {
  value: string;
  onChange: (yyyyMmDd: string) => void;
  placeholder: string;
  colors: { bg: string; border: string; text: string; placeholder: string; icon: string };
  minimumDate?: Date;
};

const pad = (n: number) => String(n).padStart(2, "0");
/** Local calendar day (not UTC), so the picked day never shifts by one */
const toYMD = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromYMD = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d) : new Date();
};

const DateField = ({ value, onChange, placeholder, colors, minimumDate }: Props) => {
  const [open, setOpen] = useState(false);
  const boxStyle = [
    Styles.input,
    { flexDirection: "row" as const, alignItems: "center" as const, gap: spacing(14), paddingVertical: 0, backgroundColor: colors.bg, borderColor: colors.border },
  ];

  if (Platform.OS === "web") {
    return createElement("input", {
      type: "date",
      value: value || "",
      min: minimumDate ? toYMD(minimumDate) : undefined,
      onChange: (e: any) => onChange(e.target.value || ""),
      style: {
        height: 50,
        borderRadius: 10,
        border: `1px solid ${colors.border}`,
        background: colors.bg,
        color: value ? colors.text : colors.placeholder,
        padding: "0 14px",
        fontSize: 16,
        fontFamily: "inherit",
      },
    });
  }

  return (
    <>
      <Pressable style={boxStyle} onPress={() => setOpen(true)}>
        <Calendar size={scale(20)} color={colors.icon} />
        <Text style={[Styles.reg16, { color: value ? colors.text : colors.placeholder }]}>
          {value ? GetDetailedDate(fromYMD(value)) : placeholder}
        </Text>
      </Pressable>
      <DatePicker
        modal
        open={open}
        mode="date"
        date={value ? fromYMD(value) : new Date()}
        minimumDate={minimumDate}
        onConfirm={(date) => {
          setOpen(false);
          onChange(toYMD(date));
        }}
        onCancel={() => setOpen(false)}
      />
    </>
  );
};

export default DateField;
