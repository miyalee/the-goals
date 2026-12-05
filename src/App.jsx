import { useEffect, useState } from "react";
import { CITIES, MEMBERS, STEPS } from "./data.js";
import SetupScreen from "./components/SetupScreen.jsx";
import AnalysisScreen from "./components/AnalysisScreen.jsx";

// A route is { screen: "setup" } or { screen: "analysis", stepIndex }
function routeFromUrl() {
    const stepId = window.location.hash.replace("#/analysis/", "");
    const index = STEPS.findIndex((step) => step.id === stepId);

    if (index >= 0) {
        return { screen: "analysis", stepIndex: index };
    }

    return { screen: "setup", stepIndex: 0 };
}

function routeToHash(route) {
    if (route.screen === "setup") {
        return "#/setup";
    }

    return `#/analysis/${STEPS[route.stepIndex].id}`;
}

function initialMembers() {
    // A direct link to an analysis page starts with both members, like the design
    if (window.location.hash.startsWith("#/analysis/")) {
        return [{ ...MEMBERS.maya }, { ...MEMBERS.alex }];
    }

    return [{ ...MEMBERS.maya }];
}

export default function App() {
    const [route, setRoute] = useState(routeFromUrl);
    const [members, setMembers] = useState(initialMembers);
    const [cities, setCities] = useState(CITIES);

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
    function goTo(nextRoute) {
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

    function showStep(index) {
        const stepIndex = Math.max(0, Math.min(STEPS.length - 1, index));

        goTo({ screen: "analysis", stepIndex });
    }

    if (route.screen === "setup") {
        return (
            <SetupScreen
                members={members}
                setMembers={setMembers}
                cities={cities}
                setCities={setCities}
                onHome={showSetup}
                onStart={() => showStep(0)}
            />
        );
    }

    return <AnalysisScreen stepIndex={route.stepIndex} cities={cities} onHome={showSetup} onStep={showStep} />;
}
