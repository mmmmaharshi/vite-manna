import { ToastProvider, toastQueue } from "@heroui/react";

/**
 * The toast overlay host. Lives in its own chunk so the toast runtime only
 * downloads after the first user interaction; every toast call site is
 * interaction-driven, so nothing can fire before this mounts.
 *
 * @returns The toast provider.
 */
const ToastHost = () => <ToastProvider placement="top" queue={toastQueue} />;

export default ToastHost;
