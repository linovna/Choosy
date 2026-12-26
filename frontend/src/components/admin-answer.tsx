import { useQuery, type QueryKey, type UseQueryOptions } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { ErrorState, Skeleton } from "@/components/feedback";
import { cn } from "@/lib/cn";

interface AnswerProps<T, K extends QueryKey> {
  query: UseQueryOptions<T, Error, T, K>;
  /** In its place until it is there. */
  waiting?: ReactNode;
  children: (data: T) => ReactNode;
}

/** While the figures of another period arrive, those shown stay. */
export function Answer<T, K extends QueryKey>({ query, waiting, children }: AnswerProps<T, K>) {
  const { data, error, refetch, isPlaceholderData } = useQuery({ ...query, placeholderData: (before) => before });
  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data)
    return (
      waiting ?? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-32 rounded-3xl" />
          <Skeleton className="h-96 rounded-3xl" />
        </div>
      )
    );
  return <div className={cn("flex flex-col gap-3 transition-opacity sm:gap-4", isPlaceholderData && "opacity-50")}>{children(data as T)}</div>;
}
