import RealtimeStatCard from "./RealtimeStatCard";
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';

import {
    Box,
    Button,
    CircularProgress,
    FormControl,
    Grid,
    Menu,
    MenuItem,
    Select,
    Typography
} from "@mui/material";
import { useState } from "react";
import { FacilityCard } from "./FacilityCard";
import { useNavigate } from "react-router-dom";
import PageTitle from "../../components/Pagetitle";
import { KeyboardArrowDownOutlined } from "@mui/icons-material";
import { useGetDashboardQuery } from "../../services/Api/dashboard.api";
import { POLL_MS } from "../../hooks/useFacilityData";
import { DESCRIPTION_OPTIONS } from "../locationManagement/LocationForm";
import HighlightLocationCard from "../../components/HighlightLocationCard";
import { findHighlightLocation } from "../../config/highlightLocation";

const FILTERS = ["all", "normal", "alert", "inactive"];

const inputStyles = {
    "& .MuiOutlinedInput-root": {
        borderRadius: "10px",
        fontSize: "13px",
        height: 36,
        backgroundColor: "#fff",
        "& fieldset": {
            borderColor: "#e0e0e0",
        },
        "&:hover fieldset": {
            borderColor: "#9CA3AF",
        },
        "&.Mui-focused fieldset": {
            borderColor: "#007A70",
            borderWidth: "1px",
        },
    },
};

// The status tab and "Filter by" value are remembered for the browser tab session, so coming back from
// View Details (or any other page) keeps the filters the user had selected instead of resetting to "all".
const FILTER_STORAGE_KEY = "realtime.statusFilter";
const DESCRIPTION_STORAGE_KEY = "realtime.descriptionFilter";

const readStored = (key: string, allowed?: string[]): string => {
    try {
        const v = sessionStorage.getItem(key);
        if (v && (!allowed || allowed.includes(v))) return v;
    } catch {
        // storage unavailable (private mode etc.) - fall back to the default
    }
    return "all";
};

const writeStored = (key: string, value: string) => {
    try {
        sessionStorage.setItem(key, value);
    } catch {
        // ignore
    }
};

const Realtime = () => {
    const [filter, setFilterState] = useState<string>(() => readStored(FILTER_STORAGE_KEY, FILTERS));
    const [descriptionFilter, setDescriptionFilterState] = useState<string>(() => readStored(DESCRIPTION_STORAGE_KEY));
    const setFilter = (value: string) => {
        setFilterState(value);
        writeStored(FILTER_STORAGE_KEY, value);
    };
    const setDescriptionFilter = (value: string) => {
        setDescriptionFilterState(value);
        writeStored(DESCRIPTION_STORAGE_KEY, value);
    };
    const [exportAnchorEl, setExportAnchorEl] = useState<null | HTMLElement>(null);
    const navigate = useNavigate();

    const { data: dashboardData, isLoading: dashboardLoading } = useGetDashboardQuery(undefined, { pollingInterval: POLL_MS });

    const next_Pg = (e: any) => {
        navigate(`/view-detail/${e}`);
    };

    const locationData = dashboardData?.locations || [];

    // Dynamically extract description options from locationData and presets
    const availableDescriptions = Array.from(
        new Set([
            ...DESCRIPTION_OPTIONS,
            ...locationData.map((c: any) => c.description).filter(Boolean)
        ])
    );

    // Apply Status + Description filters
    const filteredCards = locationData.filter((card: any) => {
        // A location's status is a list of every bucket it currently belongs
        // to (e.g. ["alert", "inactive"]), not one exclusive state, so it can
        // show up under more than one filter at once.
        const cardStatuses: string[] = card.status || [];
        const matchesStatus =
            filter === "all"
                ? true
                : filter === "normal"
                ? cardStatuses.length === 0 || cardStatuses.includes("normal")
                : filter === "alert"
                ? cardStatuses.includes("alert")
                : filter === "inactive"
                ? cardStatuses.includes("inactive")
                : true;

        const matchesDescription =
            descriptionFilter === "all"
                ? true
                : card.description?.toLowerCase() === descriptionFilter.toLowerCase();

        return matchesStatus && matchesDescription;
    });

    // The highlighted location (Boiler & WTP) is the big first card, but only when it matches the
    // current filters. It is taken out of the ordinary grid to avoid showing it twice.
    const highlight = findHighlightLocation(filteredCards);
    const gridCards = filteredCards.filter((card: any) => card !== highlight);

    const handleExportClick = (event: React.MouseEvent<HTMLButtonElement>) => {
        setExportAnchorEl(event.currentTarget);
    };

    const handleExportClose = () => {
        setExportAnchorEl(null);
    };

    const handleExport = (type: "excel" | "pdf") => {
        handleExportClose();
        let headers = "Location,Description,Status,Total Devices,Active Devices,Inactive Devices,Temperature,Humidity,AQI\n";
        let rows: string[] = [];

        const records = filteredCards || [];
        records.forEach((rec: any) => {
            const devicesList = rec.devices || [];
            const totalDevices = devicesList.length;
            const activeDevices = devicesList.filter((d: any) => d.status === "online").length;
            const inactiveDevices = totalDevices - activeDevices;

            const tempValue = devicesList.find((e: any) => e.device_type == "temperature");
            const temperature = tempValue?.metrics?.find((e: any) => e.metric_key == "temperature")?.latest_value;
            
            const allMetrics = devicesList.flatMap((d: any) => d?.metrics) || [];
            const humidity = allMetrics.find((e: any) => e.metric_key == "humidity")?.latest_value;
            const aqi = allMetrics.find((e: any) => e.metric_key == "aqi")?.latest_value;

            const dispTemp = (temperature !== undefined && temperature !== null) ? temperature : 'N/A';
            const dispHumid = (humidity !== undefined && humidity !== null) ? humidity : 'N/A';
            const dispAqi = (aqi !== undefined && aqi !== null) ? aqi : 'N/A';

            const statusLabel = (rec.status || []).join(" + ") || "normal";
            rows.push(`"${rec.location_name || ''}","${rec.description || ''}","${statusLabel}","${totalDevices}","${activeDevices}","${inactiveDevices}","${dispTemp}","${dispHumid}","${dispAqi}"`);
        });

        const content = headers + rows.join("\n");

        if (type === "excel") {
            const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.setAttribute("href", url);
            link.setAttribute("download", `realtime_monitoring.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } else {
            const printWindow = window.open("", "_blank");
            if (printWindow) {
                const tableRowsHtml = rows.map(row => {
                    const columns = row.split(",").map(col => col.replace(/^"|"$/g, ""));
                    return `
                        <tr>
                            <td>${columns[0]}</td>
                            <td>${columns[1]}</td>
                            <td>${columns[2]}</td>
                            <td>${columns[3]}</td>
                            <td>${columns[4]}</td>
                            <td>${columns[5]}</td>
                            <td>${columns[6]}</td>
                            <td>${columns[7]}</td>
                            <td>${columns[8]}</td>
                        </tr>
                    `;
                }).join("");

                printWindow.document.write(`
                    <html>
                        <head>
                            <title>EnviroWatch Realtime Report</title>
                            <style>
                                body { font-family: 'Inter', system-ui, sans-serif; padding: 40px; color: #111827; }
                                .header { border-bottom: 2px solid #007A70; padding-bottom: 20px; margin-bottom: 30px; }
                                .title { font-size: 20px; font-weight: 600; color: #374151; margin-bottom: 5px; }
                                .meta { font-size: 13px; color: #6b7280; }
                                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                                th, td { padding: 12px 16px; border-bottom: 1px solid #f3f4f6; text-align: left; font-size: 13px; }
                                th { background-color: #f3f4f6; font-weight: 600; font-size: 12px; }
                                tr:nth-child(even) td { background-color: #fafafa; }
                            </style>
                        </head>
                        <body>
                            <div class="header">
                                <div class="title">Realtime Monitoring Report</div>
                                <div class="meta"><strong>Exported on:</strong> ${new Date().toLocaleDateString()}</div>
                            </div>
                            <table>
                                <thead>
                                    <tr>
                                        <th>Location</th>
                                        <th>Description</th>
                                        <th>Status</th>
                                        <th>Total Devices</th>
                                        <th>Active Devices</th>
                                        <th>Inactive Devices</th>
                                        <th>Temperature</th>
                                        <th>Humidity</th>
                                        <th>AQI</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${tableRowsHtml}
                                </tbody>
                            </table>
                            <script>
                                window.onload = function() { window.print(); };
                            </script>
                        </body>
                    </html>
                `);
                printWindow.document.close();
            }
        }
    };

    return (
        <Box sx={{ bgcolor: "#fff", borderRadius: "20px" }}>
            <PageTitle title="Realtime Monitoring" />

            {/* Stats */}
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" }, gap: 2, my: 3 }}>
                <RealtimeStatCard count={dashboardData?.summary?.total_locations || 0} label="Total Location" />
                <RealtimeStatCard count={dashboardData?.summary?.active_alerts || 0} label="Active Alerts" />
                <RealtimeStatCard count={locationData.filter((c: any) => (c.status || []).includes("normal")).length} label="All Normal" />
                <RealtimeStatCard count={locationData.filter((c: any) => (c.status || []).includes("inactive")).length} label="Inactive" />
            </Box>

            {/* Filter + Export Bar */}
            <Box
                sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    mt: 2,
                    flexWrap: "wrap",
                    gap: 2,
                }}
            >
                <Box sx={{ display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap" }}>
                    {/* Status Filter Buttons */}
                    <Box
                        sx={{
                            display: "flex",
                            gap: 1,
                            border: "1px solid #e0e0e0",
                            borderRadius: "10px",
                            p: 0.5,
                        }}
                    >
                        {FILTERS.map((item) => {
                            const isActive = filter === item;

                            return (
                                <Box
                                    key={item}
                                    onClick={() => setFilter(item)}
                                    sx={{
                                        px: 2,
                                        py: 0.8,
                                        borderRadius: "8px",
                                        cursor: "pointer",
                                        fontSize: "13px",
                                        textTransform: "capitalize",
                                        bgcolor: isActive ? "#e6fbf8" : "transparent",
                                        color: isActive ? "#00a395" : "#555",
                                        transition: "0.2s",
                                        "&:hover": {
                                            bgcolor: isActive ? "transparent" : "#f5f5f5",
                                        },
                                    }}
                                >
                                    {item === "all" ? "All Location" : item === "inactive" ? "Inactive" : item}
                                </Box>
                            );
                        })}
                    </Box>

                    {/* Description Filter Dropdown */}
                    <FormControl sx={{ minWidth: 200, ...inputStyles }}>
                        <Select
                            value={descriptionFilter}
                            onChange={(e) => setDescriptionFilter(e.target.value)}
                            displayEmpty
                            IconComponent={KeyboardArrowDownOutlined}
                            sx={inputStyles}
                        >
                            <MenuItem value="all" sx={{ fontSize: 13 }}>
                                Filter by: All
                            </MenuItem>
                            {availableDescriptions.map((desc) => (
                                <MenuItem key={desc} value={desc} sx={{ fontSize: 13 }}>
                                    {desc}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                </Box>

                <Button
                    variant="contained"
                    onClick={handleExportClick}
                    sx={{
                        textTransform: "capitalize",
                        background: "#007A70",
                        borderRadius: "12px",
                        fontSize: "12px",
                        height: "32px"
                    }}
                    startIcon={<FileDownloadOutlinedIcon sx={{ height: "16px" }} />}
                    endIcon={<KeyboardArrowDownOutlined sx={{ height: "16px" }} />}
                >
                    Export
                </Button>
                <Menu
                    anchorEl={exportAnchorEl}
                    open={Boolean(exportAnchorEl)}
                    onClose={handleExportClose}
                >
                    <MenuItem sx={{ fontSize: "13px" }} onClick={() => handleExport("excel")}>Export as Excel (CSV)</MenuItem>
                    <MenuItem sx={{ fontSize: "13px" }} onClick={() => handleExport("pdf")}>Export as PDF</MenuItem>
                </Menu>
            </Box>

            {/* Location Cards */}
            {dashboardLoading ? (
                <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", height: "300px" }}>
                    <CircularProgress size={32} sx={{ color: "#0d9488" }} />
                </Box>
            ) : gridCards.length > 0 || highlight ? (
                <Grid container spacing={2.5} sx={{ mt: 2 }}>
                    {highlight && (
                        <Grid size={{ xs: 12 }}>
                            <HighlightLocationCard location={highlight} onViewDetails={next_Pg} />
                        </Grid>
                    )}
                    {gridCards.map((card: any, i: number) => (
                        <Grid size={{ xs: 12, sm: 6, md: 4 }} key={i}>
                            <FacilityCard data={card} status={locationData?.active_alerts} onViewDetails={next_Pg} />
                        </Grid>
                    ))}
                </Grid>
            ) : (
                <Box sx={{ textAlign: "center", py: 8, color: "#6b7280" }}>
                    <Typography variant="body1" sx={{ fontSize: 15, fontWeight: 500 }}>
                        No locations match the selected description or status filter.
                    </Typography>
                </Box>
            )}
        </Box>
    );
};

export default Realtime;