import { FormMessage } from "@/components/ui/FormMessage";
import { StateMessage } from "@/components/ui/StateMessage";

type FeedStatusProps = {
  loading: boolean;
  offlineNotice: string | null;
  error: string | null;
  emptyMessage: string | null;
  savedNotice: string | null;
  onRetry: () => void;
};

export function FeedStatus({
  loading,
  offlineNotice,
  error,
  emptyMessage,
  savedNotice,
  onRetry,
}: FeedStatusProps) {
  return (
    <>
      {offlineNotice ? (
        <FormMessage tone="gold" className="mx-5 mt-4">
          {offlineNotice}
        </FormMessage>
      ) : null}
      {loading ? <StateMessage loading message="Finding sightings…" /> : null}
      {error ? (
        <StateMessage title="Community unavailable" message={error} onRetry={onRetry} />
      ) : null}
      {emptyMessage ? (
        <StateMessage title="Your shared sky" message={emptyMessage} />
      ) : null}
      {savedNotice ? (
        <FormMessage tone="muted" className="mx-5 mt-3">
          {savedNotice}
        </FormMessage>
      ) : null}
    </>
  );
}
