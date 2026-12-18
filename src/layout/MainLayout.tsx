// src/layout/MainLayout.tsx
import { Box } from "@mui/material";
import Sidebar from "./Sidebar";
import { Outlet, useSearchParams } from "react-router-dom";
import { theme } from "../theme";
import { CONTENT_ZOOM } from "../config/layout";

const MainLayout = () => {
    // The Facility Map's fullscreen (TV) mode covers the whole screen and is not scaled.
    const [params] = useSearchParams();
    const zoom = params.get("mode") === "fullscreen" ? 1 : CONTENT_ZOOM;

    return (
        <Box sx={{ display: "flex", bgcolor: theme.palette.primary.main, padding: 0, height: "100vh", overflow: "hidden" }}>
            <Box sx={{ width: "250px", }}>
                <Sidebar />
            </Box>
            <Box component="main" sx={{ flexGrow: 1, overflowY: "scroll", bgcolor: "white", margin: 1, borderRadius: 3, padding: 2 }}>
                {/* zoom lives on an inner box so <main> keeps its fixed size and is the only thing that scrolls.
                    The box is exactly as tall as the visible area of <main> (100vh - 2*8px margin - 2*16px padding,
                    divided by the zoom since lengths inside are scaled by it), so pages that use height:100%
                    (Device / Alert / Location management) get a bounded height and scroll their own lists
                    instead of the whole page. Taller pages (Realtime, Historical...) simply overflow into <main>'s scroll. */}
                <Box sx={{ zoom, height: `calc((100vh - 48px) / ${zoom})` }}>
                    <Outlet />
                </Box>
            </Box>
        </Box>
    );
}

export default MainLayout
