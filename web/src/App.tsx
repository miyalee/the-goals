import { useEffect, useState } from "react";
import { STEPS } from "./data.ts";
import SetupScreen from "./components/SetupScreen.tsx";
import AnalysisScreen from "./components/AnalysisScreen.tsx";

type Route = { screen: "setup" | "analysis"; stepIndex: number };
function routeFromUrl(): Route {
    const stepId = window.location.hash.replace("#/analysis/", "");
    const index = STEPS.findIndex((step) => step.id === stepId);

    if (index >= 0) {
        return { screen: "analysis", stepIndex: index };
    }

    return { screen: "setup", stepIndex: 0 };
}

function routeToHash(route: Route) {
    if (route.screen === "setup") {
        return "#/setup";
    }

    return `#/analysis/${STEPS[route.stepIndex].id}`;
}

export default function App() {
    const [route, setRoute] = useState(routeFromUrl);

    // The browser back button restores the screen from the URL
    useEffect(() => {
        function handlePopState() {
            setRoute(routeFromUrl());
        }

        window.history.replaceState(null, "", routeToHash(routeFromUrl()));
        window.addEventListener("popstate", handlePopState);

        return () => window.removeEventListener("popstate", handlePopState);
    }, []);

    useEffect(() => {
        if (route.screen === "setup") {
            document.title = "The Goals · Choose your members";
        } else {
            document.title = `${STEPS[route.stepIndex].label} · The Goals`;
        }
    }, [route]);

    // Each screen gets its own history entry
    function goTo(nextRoute: Route) {
        const hash = routeToHash(nextRoute);

        if (hash !== window.location.hash) {
            window.history.pushState(null, "", hash);
        }

        setRoute(nextRoute);
        window.scrollTo({ top: 0, behavior: "instant" });
    }

    function showSetup() {
        goTo({ screen: "setup", stepIndex: 0 });
    }

    function showStep(index: number) {
        const stepIndex = Math.max(0, Math.min(STEPS.length - 1, index));

        goTo({ screen: "analysis", stepIndex });
    }

    if (route.screen === "setup") {
        return (
            <SetupScreen
                onHome={showSetup}
                onStart={() => showStep(0)}
            />
        );
    }

    return <AnalysisScreen stepIndex={route.stepIndex} onHome={showSetup} onStep={showStep} />;
}
