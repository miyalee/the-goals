import { Fragment } from "react";
import type { ReactNode } from "react";
import type { SummaryBlock as Block } from "../data.ts";
import { useAnalysis } from "../state/AnalysisContext.tsx";
import { CITIES, cityName } from "../data.ts";
import { ICONS } from "../assets.ts";
import { Avatar, HelpBadge, Person } from "./common.tsx";

function NumberedList({ items, color }: { items: string[]; color: string }) {
    return (
        <ol className="numbered-list">
            {items.map((item, index) => (
                <li className="numbered-list__item" key={item}>
                    <span className={`numbered-list__number numbered-list__number--${color}`}>{index + 1}</span>
                    {item}
                </li>
            ))}
        </ol>
    );
}

function Subheading({ block }: { block: { title: string; titleSmall?: string } }) {
    return (
        <h3 className="summary__subheading">
            {block.title}
            {block.titleSmall && <> <small>{block.titleSmall}</small></>}
        </h3>
    );
}

function Bullet({ dot = "grey", children }: { dot?: string; children: ReactNode }) {
    return (
        <li className="bullets__item">
            <span className={`bullets__dot bullets__dot--${dot}`}></span>
            <div className="bullets__text">{children}</div>
        </li>
    );
}

// "\n" in a heading becomes a line break
function Lines({ text }: { text: string }) {
    return text.split("\n").map((line, index) => (
        <span key={index}>
            {index > 0 && <br />}
            {line}
        </span>
    ));
}

function Bullets({ block }: { block: Extract<Block, { type: "bullets" }> }) {
    let heading = null;
    if (block.avatar) {
        heading = (
            <h3 className="bullets__heading">
                <Avatar memberId={block.avatar} size={26} />
                <span>{block.heading}</span>
            </h3>
        );
    } else if (block.heading) {
        heading = (
            <h3 className={`bullets__heading ${block.centered ? "is-centered" : ""}`}>
                <Lines text={block.heading} />
            </h3>
        );
    }

    return (
        <div className="bullets">
            {heading}
            <ul className="bullets__list">
                {block.items.map((item) => (
                    <Bullet dot={block.dot} key={item}>
                        {item}
                    </Bullet>
                ))}
            </ul>
        </div>
    );
}

function CityOverview() {
    const { selectedCityIds } = useAnalysis();
    const cities = selectedCityIds.map(cityName);
    const count = cities.length;
    const all = count === CITIES.length ? "all " : "";
    const noun = count === 1 ? "candidate city" : "candidate cities";

    return (
        <ul className="bullets__list bullets__list--spaced">
            <Bullet>
                <p className="bullets__lead">
                    You've selected {all}
                    <strong>
                        {count} {noun}
                    </strong>
                    . Explore their locations on the map.
                </p>
                <div className="city-tags">
                    {cities.map((city) => (
                        <span className="city-tag" key={city}>
                            {city}
                        </span>
                    ))}
                </div>
            </Bullet>
            <Bullet>Job opportunities vary by city and occupation. Let's find out where the opportunities are!</Bullet>
        </ul>
    );
}

function Rankings({ block }: { block: Extract<Block, { type: "rankings" }> }) {
    const { members } = useAnalysis();
    return (
        <div className="summary__group">
            <Subheading block={block} />
            <div className="person-cards">
                {members.map((member) => (
                    <div className={`person-card person-card--${member.id}`} key={member.id}>
                        <Person member={member} size={26} />
                        <NumberedList items={block[member.id]} color={member.id === "maya" ? "orange" : "blue"} />
                    </div>
                ))}
            </div>
        </div>
    );
}

function Trends({ block }: { block: Extract<Block, { type: "trends" }> }) {
    const { members } = useAnalysis();
    return (
        <div className="summary__group">
            <Subheading block={block} />
            <div className="person-cards">
                {members.map((member) => (
                    <div className={`person-card person-card--${member.id} person-card--trend`} key={member.id}>
                        <Person member={member} size={26} />
                        <div className={member.id === "maya" ? "trend trend--up" : "trend trend--down"}>
                            <img src={member.id === "maya" ? ICONS.trendUp : ICONS.trendDown} alt={member.id === "maya" ? "Rising" : "Falling"} />
                            <span>Job Demand</span>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

function Couple({ size }: { size: number }) {
    const { members } = useAnalysis();
    return (
        <div className="couple">
            {members.map((member, index) => (
                <Fragment key={member.id}>
                    {index > 0 && <span className="couple__and">&amp;</span>}
                    <Person member={member} size={size} />
                </Fragment>
            ))}
        </div>
    );
}

function Household({ block }: { block: Extract<Block, { type: "household" }> }) {
    return (
        <div className="summary__group">
            <h3 className="summary__subheading">
                {block.title} <HelpBadge />
            </h3>
            <div className="household-card">
                <Couple size={26} />
                <div className="household-card__ranks">
                    <NumberedList items={block.ranks} color="purple" />
                </div>
            </div>
        </div>
    );
}

function Thanks({ block }: { block: Extract<Block, { type: "thanks" }> }) {
    return (
        <div className="thanks">
            <p className="thanks__line">Thank you,</p>
            <Couple size={23} />
            <p className="thanks__result">
                <strong>{block.city}</strong> is your starting point!
            </p>
        </div>
    );
}

function Medals({ block }: { block: Extract<Block, { type: "medals" }> }) {
    const medals = [ICONS.medalFirst, ICONS.medalSecond, ICONS.medalThird];

    return (
        <ol className="household-card medals">
            {block.ranks.map((rank, index) => (
                <li className={`medals__item ${index === 0 ? "is-first" : ""}`} key={rank}>
                    <img src={medals[index]} alt={`Rank ${index + 1}`} />
                    {rank}
                </li>
            ))}
        </ol>
    );
}

export default function SummaryBlock({ block }: { block: Block }) {
    const { members } = useAnalysis();
    if (block.type === "bullets" && block.avatar && !members.some((member) => member.id === block.avatar)) {
        return null;
    }
    switch (block.type) {
        case "cityOverview":
            return <CityOverview />;
        case "rankings":
            return <Rankings block={block} />;
        case "trends":
            return <Trends block={block} />;
        case "household":
            return <Household block={block} />;
        case "thanks":
            return <Thanks block={block} />;
        case "medals":
            return <Medals block={block} />;
        default:
            return <Bullets block={block} />;
    }
}
