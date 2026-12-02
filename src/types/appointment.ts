export type AppointmentStatus = "pending" | "completed" | "cancelled";

export type AppointmentType =
  | "consultation"
  | "measurement"
  | "fitting"
  | "delivery"
  | "alteration";

export type Appointment = {
  id: string;
  clientName: string;
  clientPhone: string;
  /** What the backend saves (the web and newer app versions); clientPhone is not stored */
  phone?: string;
  clientId?: string;
  date: string;
  service: AppointmentType;
  purpose: AppointmentType;
  status: AppointmentStatus;
  notes: string;
  duration: number | string; // the web saves "1hr", "1.5hr"…; older mobile records a number of hours
  userEmail: string;
  createdAt: string;
  updatedAt: string;

  calendarEventId?: string;
};
