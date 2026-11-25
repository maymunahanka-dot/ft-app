import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * A random id kept on this phone (until the app is deleted), sent at sign-up so the team can
 * spot several referred accounts created on one device. Only used to flag for review.
 */
const KEY = "ft.device";

export const getDeviceId = async (): Promise<string> => {
  try {
    let id = await AsyncStorage.getItem(KEY);
    if (!id) {
      id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
      await AsyncStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return "";
  }
};
