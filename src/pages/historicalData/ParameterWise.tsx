import { Box, Typography } from "@mui/material";
import { LineChart } from "@mui/x-charts";
import { CONTENT_ZOOM } from "../../config/layout";

// Axis tick: two lines ("18/12" over "07:23"); tooltip header: one line.
export const formatAxisTime = (d: Date, location?: string) => {
    const day = d.getDate();
    const month = d.getMonth() + 1;
    const hours = String(d.getHours()).padStart(2, "0");
    const mins = String(d.getMinutes()).padStart(2, "0");
    return location === "tooltip" ? `${day}/${month} ${hours}:${mins}` : `${day}/${month}\n${hours}:${mins}`;
};

const ParameterWise = ({ selectedLocations, parameter, parameterLabel, allDevices, historyData, isFetchingHistory }: any) => {

    if (!selectedLocations || selectedLocations.length === 0 || !parameter) {
        return (
            <Box sx={{ border: "1px solid rgba(11, 11, 15, 0.06)", borderRadius: "16px", p: 6, mt: "16px", textAlign: "center", backgroundColor: "#fff" }}>
                <Typography variant="body1" sx={{ color: "#6b7280", fontWeight: 500 }}>
                    Select location(s) and a parameter above, then click Apply to view comparison trends.
                </Typography>
            </Box>
        );
    }

    if (isFetchingHistory) {
        return (
            <Box sx={{ border: "1px solid rgba(11, 11, 15, 0.06)", borderRadius: "16px", p: 6, mt: "16px", textAlign: "center", backgroundColor: "#fff" }}>
                <Typography variant="body1" sx={{ color: "#6b7280", fontWeight: 500 }}>
                    Loading comparison historical data from database...
                </Typography>
            </Box>
        );
    }

    // Filter database rows matching selected metric key
    const metricRows = (historyData || []).filter((r: any) => 
        r.metric_key?.toLowerCase() === parameter.toLowerCase()
    );

    if (metricRows.length === 0) {
        return (
            <Box sx={{ border: "1px solid rgba(11, 11, 15, 0.06)", borderRadius: "16px", p: 6, mt: "16px", textAlign: "center", backgroundColor: "#fff" }}>
                <Typography variant="body1" sx={{ color: "#6b7280", fontWeight: 500 }}>
                    No historical {parameterLabel || parameter} readings found in the database for the selected location(s) and date range.
                </Typography>
            </Box>
        );
    }

    // Extract unique sorted timestamps by strict millisecond chronological order
    const uniqueTimeMs: number[] = Array.from(
        new Set<number>(
            metricRows
                .map((r: any) => new Date(r.time).getTime())
                .filter((t: number) => !isNaN(t))
        )
    ).sort((a: number, b: number) => a - b);


    // Group by unique device uids
    const deviceUids = Array.from(new Set(metricRows.map((r: any) => r.device_uid)));

    const getDeviceLabel = (uid: string) => {
        const devicesList = Array.isArray(allDevices) ? allDevices : (allDevices?.devices || []);
        const dev = devicesList.find((d: any) => String(d.device_uid) === String(uid) || String(d.id) === String(uid));
        return dev?.name || uid;
    };

    const colors = ["#ef4444", "#3b82f6", "#f59e0b", "#10b981", "#8b5cf6", "#ec4899", "#06b6d4"];

    const seriesData = deviceUids.map((uid: any, idx: number) => {
        const firstRow = metricRows.find((r: any) => String(r.device_uid) === String(uid));
        const locName = firstRow?.location_name || "";
        const devName = getDeviceLabel(uid);

        const data = uniqueTimeMs.map((ms: number) => {
            const match = metricRows.find(
                (r: any) =>
                    String(r.device_uid) === String(uid) &&
                    new Date(r.time).getTime() === ms
            );
            return match && match.value != null ? Number(match.value) : null;
        });

        return {
            data,
            label: locName ? `${locName} - ${devName}` : devName,
            color: colors[idx % colors.length],
            showMark: false,
            // Each series is plotted against the combined timeline of every
            // selected location, but a given device only has a value at the
            // instants it actually reported - every other location's
            // timestamps are null for it. connectNulls draws through those
            // gaps instead of breaking the line at nearly every point.
            connectNulls: true,
            curve: "catmullRom" as const,
        };
    });

    return (
        <Box sx={{ border: "1px solid rgba(11, 11, 15, 0.06)", borderRadius: "16px", padding: 2, mt: "16px", backgroundColor: "#fff" }}>
            <Typography sx={{ fontSize: "16px", fontWeight: 500, mb: 2 }}>{parameterLabel || parameter} Comparison</Typography>
            
            {/* The page content is CSS-zoomed (CONTENT_ZOOM). Charts read the mouse position and their own size in
                different coordinate spaces, so under a zoom the hover marker drifts away from the pointer.
                Cancelling the zoom for the chart only (zoom: 1/CONTENT_ZOOM) keeps pointer and tooltip aligned;
                the height is scaled down so the chart looks the same size as before. */}
            <Box sx={{ zoom: 1 / CONTENT_ZOOM }}>
            <LineChart
                height={400 * CONTENT_ZOOM}
                style={{
                    padding: 0,
                    width: "100%"
                }}
                series={seriesData}
                xAxis={[
                    {
                        // Real timestamps on a time scale (not text labels): several readings share the same
                        // "dd/mm hh:mm" label, and a point scale merges duplicate labels, which made the hover
                        // marker land at the wrong place (e.g. the middle when pointing at the last reading).
                        data: uniqueTimeMs.map((ms: number) => new Date(ms)),
                        scaleType: "time",
                        valueFormatter: (value: Date, context: any) => formatAxisTime(value, context?.location),
                        tickLabelStyle: { fontSize: 10, fill: "#9ca3af" },
                    },
                ]}
                yAxis={[
                    {
                        tickLabelStyle: { fontSize: 10, fill: "#9ca3af" },
                    },
                ]}
                sx={{
                    ".MuiLineElement-root": { strokeWidth: 2 },
                    ".MuiChartsAxis-line": { stroke: "#e5e7eb" },
                    ".MuiChartsGrid-line": { stroke: "#f3f4f6" },
                }}
                grid={{ horizontal: true }}
                margin={{ left: 50, right: 20, top: 20, bottom: 60 }}
                slotProps={{
                    legend: {
                        direction: "horizontal",
                        position: { vertical: "bottom", horizontal: "center" },
                    },
                }}
            />
            </Box>
        </Box>
    );
};

export default ParameterWise;
