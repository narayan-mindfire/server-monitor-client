export interface ServiceStatus {
  status: "Up" | "Down" | "Unknown";
  address: string;
  details: string;
}

export interface FlightClient {
  id: number;
  name: string;
  services: {
    [serviceName: string]: ServiceStatus;
  };
}

export const flightClients: FlightClient[] = [
  {
    id: 1,
    name: "Air Transat - Staging",
    services: {
      "FTP Server": {
        status: "Down",
        address: "http://ftp.airindia.com:21",
        details: "ECONNREFUSED: Connection refused",
      },
      "FileMaker OData API": {
        status: "Down",
        address: "http://odata.airindia.com:200",
        details: "Timeout: API response took too long",
      },
      "Legacy Service": {
        status: "Unknown",
        address: "",
        details: "Service not applicable for this client",
      },
      "Node.js Backend": {
        status: "Down",
        address: "http://backend.airindia.com:200",
        details: "fetch failed - HTTP 500 Internal Server Error",
      },
      "Node.js Dev Server": {
        status: "Up",
        address: "",
        details: "Development server not in use",
      },
    },
  },
  {
    id: 2,
    name: "Air Transat - Production",
    services: {
      "FTP Server": {
        status: "Down",
        address: "http://ftp.airindia.com:21",
        details: "ECONNREFUSED: Connection refused",
      },
      "FileMaker OData API": {
        status: "Down",
        address: "http://odata.airindia.com:200",
        details: "Timeout: API response took too long",
      },
      "Legacy Service": {
        status: "Up",
        address: "",
        details: "Service not applicable for this client",
      },
      "Node.js Backend": {
        status: "Down",
        address: "http://backend.airindia.com:200",
        details: "fetch failed - HTTP 500 Internal Server Error",
      },
      "Node.js Dev Server": {
        status: "Up",
        address: "",
        details: "Development server not in use",
      },
    },
  },

  {
    id: 3,
    name: "Oman Air - Staging",
    services: {
      "FTP Server": {
        status: "Down",
        address: "http://ftp.indigo.com:21",
        details: "fetch failed - DNS resolution failed",
      },
      "FileMaker OData API": {
        status: "Down",
        address: "http://odata.indigo.com:500",
        details: "Service unavailable - HTTP 503",
      },
      "Legacy Service": {
        status: "Up",
        address: "",
        details: "Retired legacy service",
      },
      "Node.js Backend": {
        status: "Down",
        address: "http://localhost:9999",
        details: "Failed to fetch - ECONNRESET",
      },
      "Node.js Dev Server": {
        status: "Up",
        address: "",
        details: "Not deployed on remote site",
      },
    },
  },
  {
    id: 4,
    name: "Oman Air - Production",
    services: {
      "FTP Server": {
        status: "Down",
        address: "http://ftp.indigo.com:21",
        details: "fetch failed - DNS resolution failed",
      },
      "FileMaker OData API": {
        status: "Down",
        address: "http://odata.indigo.com:500",
        details: "Service unavailable - HTTP 503",
      },
      "Legacy Service": {
        status: "Up",
        address: "",
        details: "Retired legacy service",
      },
      "Node.js Backend": {
        status: "Down",
        address: "http://localhost:9999",
        details: "Failed to fetch - ECONNRESET",
      },
      "Node.js Dev Server": {
        status: "Up",
        address: "",
        details: "Not deployed on remote site",
      },
    },
  },
  {
    id: 5,
    name: "Porter - Staging",
    services: {
      "FTP Server": {
        status: "Up",
        address: "",
        details: "FTP not required for dev",
      },
      "FileMaker OData API": {
        status: "Up",
        address: "http://dev.odata.vistara.com:4000",
        details: "OK",
      },
      "Legacy Service": {
        status: "Down",
        address: "http://legacy.vistara.com:3000",
        details: "fetch failed - legacy service expired certificate",
      },
      "Node.js Backend": {
        status: "Up",
        address: "",
        details: "Backend service turned off for dev",
      },
      "Node.js Dev Server": {
        status: "Down",
        address: "http://localhost:3000",
        details: "React Dev Server crashed unexpectedly",
      },
    },
  },
  {
    id: 6,
    name: "Porter - Production",
    services: {
      "FTP Server": {
        status: "Up",
        address: "",
        details: "FTP not required for dev",
      },
      "FileMaker OData API": {
        status: "Up",
        address: "http://dev.odata.vistara.com:4000",
        details: "OK",
      },
      "Legacy Service": {
        status: "Down",
        address: "http://legacy.vistara.com:3000",
        details: "fetch failed - legacy service expired certificate",
      },
      "Node.js Backend": {
        status: "Unknown",
        address: "",
        details: "Backend service turned off for dev",
      },
      "Node.js Dev Server": {
        status: "Down",
        address: "http://localhost:3000",
        details: "React Dev Server crashed unexpectedly",
      },
    },
  },
  {
    id: 7,
    name: "Emirates - Staging",
    services: {
      "FTP Server": {
        status: "Up",
        address: "http://ftp.spicejet.com:21",
        details: "OK",
      },
      "FileMaker OData API": {
        status: "Up",
        address: "http://odata.spicejet.com:200",
        details: "OK",
      },
      "Legacy Service": {
        status: "Up",
        address: "http://legacy.spicejet.com:8080",
        details: "OK",
      },
      "Node.js Backend": {
        status: "Up",
        address: "http://backend.spicejet.com:4000",
        details: "OK",
      },
      "Node.js Dev Server": {
        status: "Up",
        address: "",
        details: "Not deployed in production",
      },
    },
  },
  {
    id: 8,
    name: "Emirates - Production",
    services: {
      "FTP Server": {
        status: "Up",
        address: "http://ftp.spicejet.com:21",
        details: "OK",
      },
      "FileMaker OData API": {
        status: "Up",
        address: "http://odata.spicejet.com:200",
        details: "OK",
      },
      "Legacy Service": {
        status: "Up",
        address: "http://legacy.spicejet.com:8080",
        details: "OK",
      },
      "Node.js Backend": {
        status: "Up",
        address: "http://backend.spicejet.com:4000",
        details: "OK",
      },
      "Node.js Dev Server": {
        status: "Up",
        address: "",
        details: "Not deployed in production",
      },
    },
  },
];
