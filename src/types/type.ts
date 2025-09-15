// Updated ServiceStatus interface to match backend SSE output
export interface ServiceStatus {
  serviceType: string;
  status: "Up" | "Down" | "Unknown";
  lastChecked: string;
  domain: string;
  errorReason?: string;
}

// Updated ClientData interface to match backend SSE output
export interface ClientData {
  clientId: number;
  clientName: string;
  environment: string | null;
  overallStatus: "Online" | "Offline";
  services: ServiceStatus[];
}

export interface AuthFormValues {
  email: string;
  name: string;
  password: string;
  // Add other form fields as needed
}
