import { t as tx } from "@/src/i18n";
/**
 * Form validation utilities.
 * Mandatory fields are required; optional fields are validated only when present.
 */

type ValidationResult<T extends string = string> = {
  isValid: boolean;
  errors: Record<T, string>;
};

/** Design form shape (create-design) */
type DesignFormData = {
  imageUrl: string;
  name: string;
  price: string;
  description: string;
  notes?: string;
};

/**
 * Validates the design form the same way as the web: the name is required; the image and
 * price are optional, but a price that is typed must be a valid number (0 or more).
 */
export function validateDesignForm(data: DesignFormData): ValidationResult<keyof DesignFormData> {
  const errors: Record<keyof DesignFormData, string> = {
    imageUrl: "",
    name: "",
    price: "",
    description: "",
    notes: "",
  };

  let isValid = true;

  if (!data.name?.trim()) {
    errors.name = tx("auto.designNameIsRequired_b254");
    isValid = false;
  }

  if (data.price?.trim()) {
    const num = parseFloat(data.price.replace(/[^0-9.]/g, ""));
    if (Number.isNaN(num) || num < 0) {
      errors.price = tx("auto.pleaseEnterAValidPrice_5fe2");
      isValid = false;
    }
  }

  return { isValid, errors };
}




