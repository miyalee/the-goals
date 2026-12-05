import { CITIES } from "../data.js";
import { ICONS } from "../assets.js";
import { Avatar, HelpBadge, Person } from "./common.jsx";

function NumberedList({ items, color }) {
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

function Subheading({ block }) {
    return (
        <h3 className="summary__subheading">
            {block.title}
            {block.titleSmall && <> <small>{block.titleSmall}</small></>}
        </h3>
    );
}

function Bullet({ dot = "grey", children }) {
    return (
        <li className="bullets__item">
            <span className={`bullets__dot bullets__dot--${dot}`}></span>
            <div className="bullets__text">{children}</div>
        </li>
    );
}

// "\n" in a heading becomes a line break
function Lines({ text }) {
    return text.split("\n").map((line, index) => (
        <span key={index}>
            {index > 0 && <br />}
            {line}
        </span>
    ));
}

function Bullets({ block }) {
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

function CityOverview({ cities }) {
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

function Rankings({ block }) {
    return (
        <div className="summary__group">
            <Subheading block={block} />
            <div className="person-cards">
                <div className="person-card person-card--maya">
                    <Person memberId="maya" size={26} />
                    <NumberedList items={block.maya} color="orange" />
                </div>
                <div className="person-card person-card--alex">
                    <Person memberId="alex" size={26} />
                    <NumberedList items={block.alex} color="blue" />
                </div>
            </div>
        </div>
    );
}

function Trends({ block }) {
    return (
        <div className="summary__group">
            <Subheading block={block} />
            <div className="person-cards">
                <div className="person-card person-card--maya person-card--trend">
                    <Person memberId="maya" size={26} />
                    <div className="trend trend--up">
                        <img src={ICONS.trendUp} alt="Rising" />
                        <span>Job Demand</span>
                    </div>
                </div>
                <div className="person-card person-card--alex person-card--trend">
                    <Person memberId="alex" size={26} />
                    <div className="trend trend--down">
                        <img src={ICONS.trendDown} alt="Falling" />
                        <span>Job Demand</span>
                    </div>
                </div>
            </div>
        </div>
    );
}

function Couple({ size }) {
    return (
        <div className="couple">
            <Person memberId="maya" size={size} />
            <span className="couple__and">&amp;</span>
            <Person memberId="alex" size={size} />
        </div>
    );
}

function Household({ block }) {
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

function Finalists({ block }) {
    return (
        <div className="summary__group">
            <h3 className="summary__subheading">
                {block.title} <HelpBadge />
            </h3>
            <div className="household-card household-card--centered">
                <Couple size={26} />
                <div className="finalists">
                    <img
                        className="finalists__pie"
                        src={ICONS.finalistsPie}
                        alt="Brisbane led seven of ten scenarios, Sydney three."
                    />
                    <ol className="numbered-list">
                        <li className="numbered-list__item">
                            <span className="numbered-list__number numbered-list__number--purple">1</span>Brisbane
                        </li>
                        <li className="numbered-list__item">
                            <span className="numbered-list__number numbered-list__number--lilac">2</span>Sydney
                        </li>
                    </ol>
                </div>
            </div>
        </div>
    );
}

function Thanks({ block }) {
    return (
        <div className="thanks">
            <p className="thanks__line">Thank you,</p>
            <p className="thanks__members">
                <Person memberId="maya" size={23} />
                <span>and</span>
                <Person memberId="alex" size={23} />
            </p>
            <p className="thanks__result">
                <strong>{block.city}</strong> is your starting point!
            </p>
        </div>
    );
}

function Medals({ block }) {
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

export default function SummaryBlock({ block, cities }) {
    switch (block.type) {
        case "cityOverview":
            return <CityOverview cities={cities} />;
        case "rankings":
            return <Rankings block={block} />;
        case "trends":
            return <Trends block={block} />;
        case "household":
            return <Household block={block} />;
        case "finalists":
            return <Finalists block={block} />;
        case "thanks":
            return <Thanks block={block} />;
        case "medals":
            return <Medals block={block} />;
        default:
            return <Bullets block={block} />;
    }
}
