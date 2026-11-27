import { Styles } from "@/src/constants/styles";
import { Colors } from "@/src/constants/theme";
import { useClientStore } from "@/src/stores/clientSlice";
import { Client } from "@/src/types/client";
import { scale, scaleFontSize, spacing } from "@/src/utils/random";
import { BottomSheetFlatList, BottomSheetModal, BottomSheetTextInput } from "@gorhom/bottom-sheet";
import { Search, User } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { useTranslation } from "react-i18next";
import { t as tx } from "@/src/i18n";

// BottomSheetTextInput crashes on web (react-native-web has no TextInput.State.currentlyFocusedInput)
const SearchTextInput = (Platform.OS === "web" ? TextInput : BottomSheetTextInput) as typeof TextInput;

type Props = {
  visible: boolean;
  onClose: () => void;
  handleOption: (client: Client) => void;
};

const SelectClientModal = ({ visible, onClose, handleOption }: Props) => {
  const { t: tx } = useTranslation();
  const clients = useClientStore((state) => state.clients);
  const isLoading = useClientStore((state) => state.loading);
  const fetchClients = useClientStore((state) => state.getClientsByTailor);

  const bottomSheetRef = useRef<BottomSheetModal>(null);
  const snapPoints = useMemo(() => ["25%", "50%", "90%"], []);

  const handleClosePress = useCallback(() => {
    bottomSheetRef.current?.dismiss();
    setTimeout(() => onClose(), 2000);
  }, [onClose]);

  useEffect(() => {
    if (visible) fetchClients("");
  }, [visible, fetchClients]);

  // Search by name, phone or email
  const [query, setQuery] = useState("");
  useEffect(() => {
    if (visible) setQuery("");
  }, [visible]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clients;
    const qDigits = q.replace(/\D/g, "");
    return clients.filter((c) => {
      const name = String(c.name ?? "").toLowerCase();
      const email = String(c.email ?? "").toLowerCase();
      const phone = String(c.phone ?? "");
      return (
        name.includes(q) ||
        email.includes(q) ||
        phone.toLowerCase().includes(q) ||
        (qDigits.length > 0 && phone.replace(/\D/g, "").includes(qDigits))
      );
    });
  }, [clients, query]);

  useEffect(() => {
    if (visible && bottomSheetRef.current) {
      bottomSheetRef.current.present();
    } else {
      bottomSheetRef.current?.dismiss();
    }
  }, [visible]);

  return (
    <BottomSheetModal
      ref={bottomSheetRef}
      snapPoints={snapPoints}
      enableDynamicSizing={false}
      enablePanDownToClose={true}
      onDismiss={handleClosePress}
      backdropComponent={({ style }) => (
        <TouchableOpacity
          onPress={handleClosePress}
          style={[
            style,
            {
              backgroundColor: "rgba(0, 0, 0, 0.5)",
            },
          ]}
        />
      )}
    >
      <BottomSheetFlatList
        key={`${clients.length}-${isLoading ? "loading" : "ready"}`}
        contentContainerStyle={styles.modalContent}
        data={shown}
        extraData={`${clients.length}-${query}`}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.searchBox}>
            <Search size={scale(16)} color={Colors.text.gray} />
            <SearchTextInput
              value={query}
              onChangeText={setQuery}
              placeholder={tx("auto.searchByNamePhoneOr_32a9")}
              placeholderTextColor="rgba(106, 114, 130, 0.7)"
              autoCorrect={false}
              autoCapitalize="none"
              style={styles.searchInput}
            />
          </View>
        }
        keyExtractor={(item: Client, index: number) => `${index}-${item.id}`}
        renderItem={({ item }: { item: Client }) => (
          <Pressable
            style={styles.item}
            onPress={() => {
              handleOption(item);
              handleClosePress();
            }}
          >
            <View style={styles.badge}>
              <User size={scale(12)} color={Colors.grey} />
            </View>
            <View style={{ gap: spacing(2) }}>
              <Text
                style={[
                  Styles.med14,
                  { color: Colors.text.black, lineHeight: 20 },
                ]}
              >
                {item.name}
              </Text>
              <Text style={[Styles.reg12, { color: Colors.text.gray }]}>
                {item.phone}
              </Text>
            </View>
          </Pressable>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={() =>
          isLoading ? (
            <ActivityIndicator size="large" color="#0000ff" />
          ) : (
            <Text style={styles.desc}>
              {query.trim() ? `${tx("auto.noMatchesFor_4d14")}${query}"` : tx("auto.noClientsFound_b875")}
            </Text>
          )
        }
      />
    </BottomSheetModal>
  );
};

export default SelectClientModal;

const styles = StyleSheet.create({
  modalContent: {
    backgroundColor: "white",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: spacing(22),
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing(8),
    paddingHorizontal: spacing(14),
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(106, 114, 130, 0.25)",
    marginBottom: spacing(8),
  },
  searchInput: {
    flex: 1,
    paddingVertical: spacing(12),
    fontSize: 15,
    color: "#1f2937",
  },
  badge: {
    width: 40,
    aspectRatio: 1,
    backgroundColor: "rgba(10, 10, 10, 0.1)",
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 100,
  },
  item: {
    flexDirection: "row",
    justifyContent: "flex-start",
    alignItems: "center",
    paddingVertical: spacing(12),
    gap: spacing(8),
  },
  separator: {
    height: 1,
    backgroundColor: "#eee",
  },
  desc: {
    fontFamily: "medium",
    fontSize: scaleFontSize(15),
    color: Colors.black,
    textAlign: "center",
  },
});
