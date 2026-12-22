import { useEffect, useState } from "react";
import TruncatedText from "./TruncatedText.tsx";
import type { Member } from "../data.ts";
import { AVATARS, ICONS } from "../assets.ts";
import { useAnalysis } from "../state/AnalysisContext.tsx";

export function Avatar({ memberId, size }: { memberId: Member["id"]; size: number }) {
    return <img className={`avatar avatar--${size}`} src={AVATARS[memberId]} alt="" />;
}

export function Header({ onHome }: { onHome: () => void }) {
    const { members } = useAnalysis();

    return (
        <header className="app-header">
            <div className="app-header__inner">
                <button className="brand" type="button" onClick={onHome} aria-label="The Goals, back to analysis setup">
                    <span className="brand__mark">
                        <img src={ICONS.logo} alt="" />
                    </span>
                    <strong className="brand__name">The Goals</strong>
                </button>

                <div className="user-chip">
                    <Avatar memberId="maya" size={29} />
                    <TruncatedText className="user-chip__name" text={members[0].name} />
                </div>
            </div>
        </header>
    );
}

export function Person({ member, size }: { member: Member; size: number }) {
    return (
        <span className={`person person--${member.id}`}>
            <Avatar memberId={member.id} size={size} />
            <strong className="person__name">{member.name}</strong>
            <TruncatedText className="person__occupation" text={member.occupation.title} />
        </span>
    );
}

export function HelpBadge() {
    return (
        <span className="help-badge" title="How this score works" aria-label="How this score works">
            ?
        </span>
    );
}

// A short message for features that are not built yet; it clears itself after a few seconds.
export function useNotice() {
    const [notice, setNotice] = useState({ text: "", id: 0 });

    useEffect(() => {
        if (!notice.text) {
            return;
        }

        const timer = setTimeout(() => setNotice({ text: "", id: 0 }), 2500);
        return () => clearTimeout(timer);
    }, [notice]);

    const show = (text: string) => setNotice((current) => ({ text, id: current.id + 1 }));
    return [notice.text, show] as const;
}

export function Notice({ text }: { text: string }) {
    return (
        <p className="notice" role="status">
            {text}
        </p>
    );
}
