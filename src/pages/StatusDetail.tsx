import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusIndicator } from "@/components/status/StatusIndicator";
import {
  ArrowLeft,
  Server,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  Download,
  Clock,
  Activity,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import api from "@/config/axios";
import { toast } from "sonner";
import { backendRoute } from "@/utils/constants";
import type { ClientData } from "@/types/type";

export default function ClientDetailPage() {
  const params = useParams();
  const navigate = useNavigate();
  const clientId = Number.parseInt(params.id as string);

  const [clientData, setClientData] = useState<ClientData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedServices, setExpandedServices] = useState<Set<string>>(
    new Set()
  );

  const eventSourceRef = useRef<EventSource | null>(null);
  const initialDataLoadedRef = useRef(false);

  const establishSseConnection = useCallback(() => {
    if (isNaN(clientId) || clientId <= 0) {
      setError("Invalid client ID provided in URL.");
      setLoading(false);
      return;
    }

    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }

    const newEventSource = new EventSource(
      `${backendRoute.baseRoute}${backendRoute.status.status}?clientId=${clientId}`
    );
    eventSourceRef.current = newEventSource;

    newEventSource.addEventListener("connected", () => {
      // setLoading(true);
      initialDataLoadedRef.current = false;
      setError(null);
      toast.info(`Client ${clientId}: Connecting for real-time updates...`, {
        description: "Please wait while we fetch the latest service statuses.",
        duration: 3000,
      });
    });

    newEventSource.addEventListener("cachedUpdate", (event) => {
      try {
        const cachedClient: ClientData = JSON.parse(event.data);

        if (cachedClient.clientId === clientId) {
          setClientData(cachedClient);
          setLoading(false);
          initialDataLoadedRef.current = true;
          toast.success(`Client ${clientId}: Statuses loaded!`, {
            description: "Displaying cached real-time data.",
            duration: 2000,
          });
        }
        setRefreshing(false);
      } catch (error) {
        console.error(
          `Client ${clientId}: Error processing cachedUpdate event:`,
          error
        );
        toast.error("Error loading cached data.", {
          description: "There was an issue with the received cached data.",
          duration: 3000,
        });
        setLoading(false);
        setRefreshing(false);
        setError("Failed to load initial cached data.");
      }
    });
    newEventSource.addEventListener("clientUpdate", (event) => {
      try {
        const updatedClient: ClientData = JSON.parse(event.data);

        if (updatedClient.clientId === clientId) {
          setClientData(updatedClient);
          if (!initialDataLoadedRef.current) {
            setLoading(false);
            initialDataLoadedRef.current = true;
            toast.success(`Client ${clientId}: Real-time updates active!`, {
              description: "Displaying live service statuses.",
              duration: 2000,
            });
          }
          setRefreshing(false);
          setError(null);
        }
      } catch (error) {
        console.error(
          `Client ${clientId}: Error processing real-time update:`,
          error
        );
        toast.error("Error processing real-time update.", {
          description: "There was an issue with the received data.",
          duration: 3000,
        });
        setRefreshing(false);
      }
    });

    newEventSource.onerror = (errorEvent) => {
      console.error(`Client ${clientId}: SSE connection error:`, errorEvent);

      setRefreshing(false);

      if (!initialDataLoadedRef.current) {
        setLoading(false);
        setError("Real-time connection failed or lost.");
        toast.error(`Client ${clientId}: Initial connection failed!`, {
          description: "Could not establish real-time updates.",
          duration: 5000,
        });
      } else {
        toast.error(`Client ${clientId}: Real-time connection lost!`, {
          description: "Attempting to reconnect in 5 seconds...",
          duration: 5000,
        });
      }

      newEventSource.close();
      setTimeout(() => establishSseConnection(), 5000);
    };

    newEventSource.onopen = () => {};

    newEventSource.addEventListener("error", (event) => {
      try {
        const errorData = JSON.parse((event as MessageEvent).data);
        toast.error(
          errorData.message || `Client ${clientId}: An SSE error occurred.`,
          {
            description: errorData.error || "Please check server logs.",
            duration: 5000,
          }
        );
      } catch (parseError) {
        console.error(
          `Client ${clientId}: Failed to parse custom error event data:`,
          parseError
        );
        toast.error(`Client ${clientId}: An unknown SSE error occurred.`, {
          duration: 5000,
        });
      }
    });
  }, [clientId]);
  useEffect(() => {
    setLoading(true);
    establishSseConnection();

    return () => {
      if (eventSourceRef.current) {
        console.log(
          `Client ${clientId}: Cleaning up SSE connection on unmount.`
        );
        eventSourceRef.current.close();
      }
    };
  }, [establishSseConnection]);
  const handleRefresh = async () => {
    setRefreshing(true);
    toast.info("Initiating scan for client...", {
      description:
        "Service monitoring is starting, updates will appear in real-time.",
      duration: 3000,
    });
    try {
      await api.post(`${backendRoute.status.status}/trigger`, {
        targetClientId: clientId,
      });
    } catch (err) {
      console.error("Error triggering manual refresh:", err);
      toast.error("Failed to trigger scan.", {
        description: "Could not send refresh request to the server.",
        duration: 3000,
      });
      setRefreshing(false);
    }
  };

  const serviceStats = useMemo(() => {
    if (!clientData || !Array.isArray(clientData.services)) {
      return { total: 0, up: 0, down: 0, unknown: 0 };
    }

    const services = clientData.services;
    return {
      total: services.length,
      up: services.filter((service) => service.status === "Up").length,
      down: services.filter((service) => service.status === "Down").length,
      unknown: services.filter((service) => service.status === "Unknown")
        .length,
    };
  }, [clientData]);
  const handleExportReport = useCallback(() => {
    if (!clientData) {
      toast.error("No data to export.", {
        description: "Please wait for client data to load.",
      });
      return;
    }

    const csvHeader = "Service Name,Status,Domain,Last Checked,Error Reason\n";
    const csvRows = clientData.services
      .map((service) => {
        const escapeCsv = (field: string | Date | undefined | null) => {
          if (field === undefined || field === null) return '""';
          let str = String(field);
          if (typeof field === "string" && !isNaN(new Date(field).getTime())) {
            str = new Date(field).toLocaleString();
          }

          if (str.includes(",") || str.includes('"') || str.includes("\n")) {
            return `"${str.replace(/"/g, '""')}"`;
          }
          return str;
        };

        return [
          escapeCsv(service.serviceType),
          escapeCsv(service.status?.toUpperCase() || "UNKNOWN"),
          escapeCsv(service.domain),
          escapeCsv(service.lastChecked),
          escapeCsv(service.errorReason),
        ].join(",");
      })
      .join("\n");

    const csvContent = csvHeader + csvRows;
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${clientData.clientName.replace(
      /\s+/g,
      "_"
    )}_status_report.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Report exported!", {
      description: "CSV file downloaded successfully.",
    });
  }, [clientData]);
  const toggleServiceExpansion = (serviceType: string) => {
    setExpandedServices((prev) => {
      const newExpanded = new Set(prev);
      if (newExpanded.has(serviceType)) {
        newExpanded.delete(serviceType);
      } else {
        newExpanded.add(serviceType);
      }
      return newExpanded;
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="text-gray-600 text-sm">Loading client data...</p>
        </div>
      </div>
    );
  }

  // Error state display
  if (error || !clientData) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-6 text-center">
            <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">
              {error?.includes("Invalid client ID")
                ? "Invalid Client ID"
                : error?.includes("not found")
                ? "Client Not Found"
                : "Error Loading Data"}
            </h2>
            <p className="text-gray-600 mb-4">
              {error ||
                "The requested client could not be loaded or connection failed."}
            </p>
            <div className="space-y-2">
              <Button
                onClick={() => {
                  setError(null);
                  setLoading(true);
                  establishSseConnection();
                }}
                className="w-full"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Try Reconnecting
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate("/")}
                className="w-full"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Home
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Main content display
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Header Section */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
          {/* Mobile Header Layout */}
          <div className="flex flex-col space-y-4 sm:hidden">
            <div className="flex items-center justify-between">
              <Button
                variant="ghost"
                onClick={() => navigate("/")}
                className="hover:bg-gray-100 p-2"
                size="sm"
              >
                <ArrowLeft className="h-4 w-4 mr-1" />
                Back
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  onClick={handleExportReport}
                  className="p-2 bg-transparent"
                  size="sm"
                >
                  <Download className="h-4 w-4" />
                </Button>
                <Button
                  onClick={handleRefresh}
                  disabled={refreshing}
                  className="p-2"
                  size="sm"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                  />
                </Button>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 bg-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
                <Server className="h-4 w-4 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-lg font-bold text-gray-900 truncate">
                  {clientData.clientName}
                </h1>
                <p className="text-sm text-gray-600">
                  {clientData.environment}
                </p>
              </div>
            </div>
          </div>

          {/* Desktop Header Layout */}
          <div className="hidden sm:flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                onClick={() => navigate("/")}
                className="hover:bg-gray-100"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Home
              </Button>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 bg-blue-600 rounded-lg flex items-center justify-center">
                  <Server className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-gray-900">
                    {clientData.clientName}
                  </h1>
                  <p className="text-gray-600">
                    {clientData.environment} • Service Status Overview
                  </p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={handleExportReport}
                className="flex items-center gap-2 bg-transparent"
              >
                <Download className="h-4 w-4" />
                Export Report
              </Button>
              <Button
                onClick={handleRefresh}
                disabled={refreshing}
                className="ml-4 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors flex items-center gap-2"
              >
                <RefreshCw
                  className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                />
                {refreshing ? "Refreshing..." : "Refresh"}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8">
        {/* Summary Statistics Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 mb-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium">
                Total
              </CardTitle>
              <Activity className="h-3 w-3 sm:h-4 sm:w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-lg sm:text-2xl font-bold">
                {serviceStats.total}
              </div>
              <p className="text-xs text-muted-foreground">Services</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium">
                Online
              </CardTitle>
              <div className="h-3 w-3 sm:h-4 sm:w-4 rounded-full bg-green-500"></div>
            </CardHeader>
            <CardContent>
              <div className="text-lg sm:text-2xl font-bold text-green-600">
                {serviceStats.up}
              </div>
              <p className="text-xs text-muted-foreground">
                {serviceStats.total > 0
                  ? ((serviceStats.up / serviceStats.total) * 100).toFixed(0)
                  : 0}
                %
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium">
                Offline
              </CardTitle>
              <AlertCircle className="h-3 w-3 sm:h-4 sm:w-4 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="text-lg sm:text-2xl font-bold text-red-600">
                {serviceStats.down}
              </div>
              <p className="text-xs text-muted-foreground">Issues</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium">
                Unknown
              </CardTitle>
              <div className="h-3 w-3 sm:h-4 sm:w-4 rounded-full bg-gray-400"></div>
            </CardHeader>
            <CardContent>
              <div className="text-lg sm:text-2xl font-bold text-gray-600">
                {serviceStats.unknown}
              </div>
              <p className="text-xs text-muted-foreground">Checking</p>
            </CardContent>
          </Card>
        </div>

        {/* Last Updated & SSE Info */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between bg-white/60 backdrop-blur-sm rounded-lg px-4 py-3 border border-gray-200/50 gap-2">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <Clock className="h-4 w-4" />
            <span className="text-xs sm:text-sm">
              Last updated:{" "}
              {clientData.services &&
              clientData.services.length > 0 &&
              clientData.services[0].lastChecked
                ? new Date(clientData.services[0].lastChecked).toLocaleString()
                : "N/A"}
            </span>
          </div>
          <div className="flex items-center gap-1 text-xs text-gray-500">
            <div className="h-2 w-2 bg-green-500 rounded-full animate-pulse"></div>
            <span>Real-time updates via SSE</span>
          </div>
        </div>

        {/* Service Details Card */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg font-semibold">
              Service Status Details
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {!clientData.services || clientData.services.length === 0 ? (
              <div className="p-6 text-center text-gray-500">
                <Activity className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No services configured for this client.</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {clientData.services.map((service) => {
                  const isExpanded = expandedServices.has(service.serviceType);
                  return (
                    <div
                      key={service.serviceType} // Use serviceType as a stable key
                      className="transition-colors"
                    >
                      {/* Mobile Layout for Service Row */}
                      <div className="sm:hidden">
                        <div
                          className="px-4 py-4 hover:bg-gray-50/50 cursor-pointer"
                          onClick={() =>
                            toggleServiceExpansion(service.serviceType)
                          }
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                              <StatusIndicator
                                status={service.status}
                                size="sm"
                              />
                              <div className="flex-1 min-w-0">
                                <h4 className="font-medium text-gray-900 text-sm truncate">
                                  {service.serviceType}
                                </h4>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 ml-2">
                              <Badge
                                className={
                                  service.status === "Up"
                                    ? "bg-green-100 text-green-700 border-green-200 text-xs"
                                    : service.status === "Down"
                                    ? "bg-red-100 text-red-700 border-red-200 text-xs"
                                    : "bg-gray-100 text-gray-600 border-gray-200 text-xs"
                                }
                              >
                                {service.status === "Up"
                                  ? "Online"
                                  : service.status === "Down"
                                  ? "Offline"
                                  : "Unknown"}
                              </Badge>
                              {isExpanded ? (
                                <ChevronUp className="h-4 w-4 text-gray-400" />
                              ) : (
                                <ChevronDown className="h-4 w-4 text-gray-400" />
                              )}
                            </div>
                          </div>

                          {/* Expanded Details for Mobile */}
                          {isExpanded && (
                            <div className="mt-3 pl-7 space-y-2">
                              {service.domain && (
                                <div className="flex items-center gap-2 text-xs text-gray-500">
                                  <ExternalLink className="h-3 w-3 flex-shrink-0" />
                                  <span className="font-mono bg-gray-100 px-2 py-1 rounded break-all">
                                    {service.domain}
                                  </span>
                                </div>
                              )}
                              <div className="text-xs text-gray-500">
                                Last check:{" "}
                                {service.lastChecked
                                  ? new Date(
                                      service.lastChecked
                                    ).toLocaleString()
                                  : "N/A"}
                              </div>
                              {service.status !== "Up" &&
                                service.errorReason && (
                                  <div className="flex items-start gap-2 text-xs text-red-500">
                                    <AlertCircle className="h-3 w-3 flex-shrink-0 mt-0.5" />
                                    <span className="italic">
                                      {service.errorReason}
                                    </span>
                                  </div>
                                )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Desktop Layout for Service Row */}
                      <div className="hidden sm:block px-6 py-4 hover:bg-gray-50/50 transition-colors">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <StatusIndicator
                              status={service.status}
                              size="sm"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-3 mb-1">
                                <h4 className="font-medium text-gray-900">
                                  {service.serviceType}
                                </h4>
                                {service.domain && (
                                  <div className="flex items-center gap-1 text-xs text-gray-500">
                                    <ExternalLink className="h-3 w-3" />
                                    <span className="font-mono bg-gray-100 px-2 py-1 rounded max-w-xs truncate">
                                      {service.domain}
                                    </span>
                                  </div>
                                )}
                              </div>
                              <p className="text-sm text-gray-600">
                                Last checked:{" "}
                                {service.lastChecked
                                  ? new Date(
                                      service.lastChecked
                                    ).toLocaleString()
                                  : "N/A"}
                              </p>
                              {service.status !== "Up" &&
                                service.errorReason && (
                                  <p className="text-sm text-red-500 italic mt-1">
                                    {service.errorReason}
                                  </p>
                                )}
                            </div>
                          </div>
                          <div className="flex items-center gap-3 ml-4">
                            <div className="text-right text-xs text-gray-500 hidden lg:block">
                              <div>
                                {service.lastChecked
                                  ? new Date(
                                      service.lastChecked
                                    ).toLocaleTimeString()
                                  : "N/A"}
                              </div>
                            </div>
                            <Badge
                              className={
                                service.status === "Up"
                                  ? "bg-green-100 text-green-700 border-green-200"
                                  : service.status === "Down"
                                  ? "bg-red-100 text-red-700 border-red-200"
                                  : "bg-gray-100 text-gray-600 border-gray-200"
                              }
                            >
                              {service.status === "Up"
                                ? "Online"
                                : service.status === "Down"
                                ? "Offline"
                                : "Unknown"}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
