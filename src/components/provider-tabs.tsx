import { Tabs } from "./nav";

const TABS = [{ href: "/provide/listings", label: "My listings" }, { href: "/provide/enquiries", label: "Enquiries received" }, { href: "/provide/viewings", label: "Viewings received" }];

export const ProviderTabs = () => <div className="mb-6"><Tabs items={TABS} label="Provider area" /></div>;
