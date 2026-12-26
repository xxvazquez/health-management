import { Icon } from "./parts/icons";

/** How heavy a day of the period can be, from the least on, as stored. */
export const FLOWS = ["Light", "Medium", "Heavy", "Super Heavy"];
export const flowName = (flow: string) => flow.charAt(0) + flow.slice(1).toLowerCase();

/** One drop more for each step. */
export const Drops = ({ flow }: { flow: string }) => (
  <span className="drops">
    {FLOWS.slice(0, FLOWS.indexOf(flow) + 1).map((one) => (
      <Icon key={one} name="blood" size={10} />
    ))}
  </span>
);
