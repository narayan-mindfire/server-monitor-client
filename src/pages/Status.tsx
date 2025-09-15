import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import AppTable, { type ColumnConfig } from "../components/AppTable";
import {
  StatusIndicator,
  StatusBadge,
} from "../components/status/StatusIndicator";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Eye, Server, AlertTriangle, RefreshCw } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Logo from "../assets/Logo.png";
import { toast } from "sonner";
import api from "@/config/axios";
import { backendRoute } from "@/utils/constants";
import type { ClientData } from "../types/type";

export default function FlightStatusApp() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortConfig, setSortConfig] = useState<{
    key: string;
    order: "asc" | "desc";
  }>({
    key: "clientName",
    order: "asc",
  });

  const [clientStatuses, setClientStatuses] = useState<ClientData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isTriggering, setIsTriggering] = useState(false);
  const initialDataLoadedRef = useRef(false);
  const eventSourceRef = useRef<EventSource | null>(null);

  const establishSseConnection = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }

    const newEventSource = new EventSource(
      `${backendRoute.baseRoute}${backendRoute.status.status}`
    );
    eventSourceRef.current = newEventSource;

    newEventSource.addEventListener("connected", () => {
      setIsLoading(true);
      initialDataLoadedRef.current = false;
      toast.info("Connecting to real-time updates...", {
        description: "Please wait while we fetch the latest service statuses.",
        duration: 3000,
      });
    });

    newEventSource.addEventListener("cachedUpdate", (event) => {
      try {
        console.log("Received cachedUpdate event.");
        const cachedClients: ClientData[] = JSON.parse(event.data);
        setClientStatuses(cachedClients);
        setIsLoading(false);
        initialDataLoadedRef.current = true;
        toast.success("Service statuses loaded!", {
          description: "Displaying cached real-time data.",
          duration: 3000,
        });
      } catch (error) {
        console.error("Error processing cachedUpdate event:", error);
        toast.error("Error loading cached data.", {
          description: "There was an issue with the received cached data.",
          duration: 3000,
        });
      }
    });

    newEventSource.addEventListener("clientUpdate", (event) => {
      try {
        console.log("Received clientUpdate event.");
        setIsTriggering(false);
        const updatedClient: ClientData = JSON.parse(event.data);

        setClientStatuses((prevStatuses) => {
          const existingIndex = prevStatuses.findIndex(
            (client) => client.clientId === updatedClient.clientId
          );

          if (existingIndex !== -1) {
            const newStatuses = [...prevStatuses];
            newStatuses[existingIndex] = updatedClient;
            return newStatuses;
          } else {
            return [...prevStatuses, updatedClient];
          }
        });

        if (!initialDataLoadedRef.current) {
          setIsLoading(false);
          initialDataLoadedRef.current = true;
          toast.success("Real-time updates active!", {
            description: "Displaying live service statuses.",
            duration: 3000,
          });
        }
      } catch (error) {
        console.error("Error processing clientUpdate event:", error);
        toast.error("Error processing real-time update.", {
          description: "There was an issue with the received data.",
          duration: 3000,
        });
      }
    });

    newEventSource.onerror = (errorEvent) => {
      setIsLoading(false);
      initialDataLoadedRef.current = true;
      console.error("SSE connection error:", errorEvent);
      toast.error("Real-time connection lost or failed!", {
        description: "Attempting to reconnect in 5 seconds...",
        duration: 5000,
      });
      newEventSource.close();
      setTimeout(() => establishSseConnection(), 5000);
    };

    newEventSource.onopen = () => {
      console.log("SSE connection opened.");
    };

    newEventSource.addEventListener("error", (event) => {
      console.error("Custom SSE Error Event:", event);
      try {
        const errorData = JSON.parse((event as MessageEvent).data);
        toast.error(errorData.message || "An SSE error occurred.", {
          description: errorData.error || "Please check server logs.",
          duration: 5000,
        });
      } catch (parseError) {
        console.error("Failed to parse custom error event data:", parseError);
        toast.error("An unknown SSE error occurred.", { duration: 5000 });
      }
    });
  }, []);

  useEffect(() => {
    establishSseConnection();

    return () => {
      if (eventSourceRef.current) {
        console.log("Cleaning up SSE connection on component unmount.");
        eventSourceRef.current.close();
      }
    };
  }, [establishSseConnection]);

  const handleRefresh = async () => {
    setIsTriggering(true);
    toast.info("Initiating scan for client...", {
      description:
        "Service monitoring is starting, updates will appear in real-time.",
      duration: 3000,
    });

    try {
      await api.post(`${backendRoute.status.status}/trigger`, {});
    } catch (error) {
      console.error("Error triggering manual refresh:", error);
      toast.error("Failed to trigger scan.", {
        description: "Could not send refresh request to the server.",
        duration: 3000,
      });
      setIsTriggering(false);
    }
  };

  const filteredAndSortedData = useMemo(() => {
    if (!Array.isArray(clientStatuses)) {
      return [];
    }
    const filtered = clientStatuses.filter((client) =>
      client.clientName.toLowerCase().includes(searchQuery.toLowerCase())
    );

    if (sortConfig.key) {
      filtered.sort((a, b) => {
        if (sortConfig.key === "clientName") {
          return sortConfig.order === "asc"
            ? a.clientName.localeCompare(b.clientName)
            : b.clientName.localeCompare(a.clientName);
        }
        if (["ftp", "filemakerAdminApi", "overall"].includes(sortConfig.key)) {
          const getSortableStatus = (status: "Up" | "Down" | "Unknown") => {
            if (status === "Up") return 3;
            if (status === "Unknown") return 2;
            return 1;
          };

          let statusA: "Up" | "Down" | "Unknown";
          let statusB: "Up" | "Down" | "Unknown";

          if (sortConfig.key === "overall") {
            statusA = a.overallStatus === "Online" ? "Up" : "Down";
            statusB = b.overallStatus === "Online" ? "Up" : "Down";
          } else {
            statusA = getServiceStatus(
              a,
              sortConfig.key === "ftp" ? "FTP Server" : "FileMaker Admin API"
            );
            statusB = getServiceStatus(
              b,
              sortConfig.key === "ftp" ? "FTP Server" : "FileMaker Admin API"
            );
          }

          const valA = getSortableStatus(statusA);
          const valB = getSortableStatus(statusB);

          return sortConfig.order === "asc" ? valA - valB : valB - valA;
        }
        return 0;
      });
    }

    return filtered;
  }, [searchQuery, sortConfig, clientStatuses]);

  const paginatedData = useMemo(() => {
    const startIndex = (page - 1) * limit;
    return filteredAndSortedData.slice(startIndex, startIndex + limit);
  }, [filteredAndSortedData, page, limit]);

  const overallStats = useMemo(() => {
    let totalServices = 0;
    let upServices = 0;
    let downServices = 0;
    let unknownServices = 0;

    if (!Array.isArray(clientStatuses)) {
      return {
        totalServices: 0,
        upServices: 0,
        downServices: 0,
        unknownServices: 0,
        uptimePercentage: "0.0",
      };
    }

    clientStatuses.forEach((client) => {
      client.services.forEach((service) => {
        totalServices++;
        if (service.status === "Up") upServices++;
        else if (service.status === "Down") downServices++;
        else unknownServices++;
      });
    });

    return {
      totalServices,
      upServices,
      downServices,
      unknownServices,
      uptimePercentage:
        totalServices > 0
          ? ((upServices / totalServices) * 100).toFixed(1)
          : "0.0",
    };
  }, [clientStatuses]);

  const columns: ColumnConfig[] = [
    {
      id: "clientName",
      label: "Client Name",
      width: 30,
      minWidth: 180,
      sortable: true,
      defaultSort: true,
    },
    {
      id: "ftp",
      label: "FTP Server",
      width: 20,
      minWidth: 100,
      align: "center",
      sortable: true,
    },
    {
      id: "filemakerAdminApi",
      label: "FileMaker Admin API",
      width: 25,
      minWidth: 100,
      align: "center",
      sortable: true,
    },

    {
      id: "overall",
      label: "Overall Status",
      width: 20,
      minWidth: 120,
      align: "center",
      sortable: true,
    },
    {
      id: "action",
      label: "Actions",
      width: 5,
      minWidth: 80,
      align: "center",
      sortable: false,
    },
  ];

  const handleSort = (columnId: string, order: "asc" | "desc") => {
    setSortConfig({ key: columnId, order });
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    setPage(1);
  };

  const handleViewDetails = (client: ClientData) => {
    navigate(`/status/${client.clientId}`);
  };

  const getServiceStatus = useCallback(
    (client: ClientData, serviceType: string): "Up" | "Down" | "Unknown" => {
      const service = client.services.find(
        (s) => s.serviceType === serviceType
      );
      if (service && (service.status === "Up" || service.status === "Down")) {
        return service.status;
      }
      return "Unknown";
    },
    []
  );

  const renderRow = useCallback(
    (client: ClientData, columns: ColumnConfig[]) => (
      <div
        key={client.clientId}
        className="flex items-center px-4 py-4 hover:bg-blue-50/50 transition-colors"
      >
        {columns.map((column) => (
          <div
            key={column.id}
            className="px-2 flex-shrink-0"
            style={{
              width: `${column.width}%`,
              minWidth: `${
                column.minWidth || Math.max(column.width * 8, 100)
              }px`,
              textAlign: column.align || "left",
            }}
          >
            {column.id === "clientName" && (
              <div className="flex items-center gap-2">
                <span className="font-medium text-gray-900 truncate">
                  {client.clientName}
                </span>
              </div>
            )}

            {column.id === "ftp" && (
              <StatusIndicator
                status={getServiceStatus(client, "FTP Server")}
              />
            )}

            {column.id === "filemakerAdminApi" && (
              <StatusIndicator
                status={getServiceStatus(client, "FileMaker Admin API")}
              />
            )}

            {column.id === "legacy" && (
              <StatusIndicator
                status={getServiceStatus(client, "Legacy Service")}
              />
            )}

            {column.id === "backend" && (
              <StatusIndicator
                status={getServiceStatus(client, "Node.js Backend")}
              />
            )}

            {column.id === "devserver" && (
              <StatusIndicator
                status={getServiceStatus(client, "Dev Server")}
              />
            )}

            {column.id === "overall" && (
              <StatusBadge
                status={client.overallStatus === "Online" ? "Up" : "Down"}
              />
            )}

            {column.id === "action" && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleViewDetails(client)}
                className="h-8 w-8 p-0 hover:bg-blue-100 cursor-pointer"
              >
                <Eye className="h-4 w-4 text-blue-600" />
              </Button>
            )}
          </div>
        ))}
      </div>
    ),
    [getServiceStatus, handleViewDetails]
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-full lg:max-w-[85%] mx-auto px-4 py-6">
          <div className="flex items-center ">
            <div className="rounded-lg flex items-center justify-center flex-shrink-0">
              <img src={Logo} className="h-22 w-22" />
            </div>
            <div className="min-w-0 flex-grow">
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900 truncate">
                Flight Service Status Monitor
              </h1>
              <p className="text-sm sm:text-base text-gray-600 truncate">
                Real-time monitoring of airline service infrastructure
              </p>
            </div>
            <Button
              onClick={handleRefresh}
              disabled={isTriggering}
              className="ml-4 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors flex items-center gap-2"
            >
              {isTriggering ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Refreshing...
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" />
                  Refresh
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-full lg:max-w-[85%] mx-auto px-4 py-8">
        {/* Statistics Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium">
                Total Services
              </CardTitle>
              <Server className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-xl sm:text-2xl font-bold">
                {overallStats.totalServices}
              </div>
              <p className="text-xs text-muted-foreground">
                Across all clients
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium">
                Online Services
              </CardTitle>
              <div className="h-4 w-4 rounded-full bg-green-500 flex-shrink-0"></div>
            </CardHeader>
            <CardContent>
              <div className="text-xl sm:text-2xl font-bold text-green-600">
                {overallStats.upServices}
              </div>
              <p className="text-xs text-muted-foreground">
                {overallStats.uptimePercentage}% uptime
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium">
                Offline Services
              </CardTitle>
              <AlertTriangle className="h-4 w-4 text-red-500 flex-shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-xl sm:text-2xl font-bold text-red-600">
                {overallStats.downServices}
              </div>
              <p className="text-xs text-muted-foreground">Require attention</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium">
                Unknown Services
              </CardTitle>
              <div className="h-4 w-4 rounded-full bg-gray-400 flex-shrink-0"></div>
            </CardHeader>
            <CardContent>
              <div className="text-xl sm:text-2xl font-bold text-gray-600">
                {overallStats.unknownServices}
              </div>
              <p className="text-xs text-muted-foreground">Status N/A</p>
            </CardContent>
          </Card>
        </div>

        {/* Main Table */}
        <AppTable
          columns={columns}
          data={paginatedData}
          page={page}
          setPage={setPage}
          limit={limit}
          setLimit={setLimit}
          totalCount={filteredAndSortedData.length}
          loading={isLoading}
          emptyMessage="No client services found. Connecting for real-time updates or trigger a scan to populate data."
          renderRow={renderRow}
          onSort={handleSort}
          onSearch={handleSearch}
          className="shadow-lg"
        />
      </div>
    </div>
  );
}
