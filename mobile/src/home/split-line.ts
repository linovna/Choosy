import { api, type DividingDuel, type HomeToday, type Verdict } from "@choosy/shared/api";
import { asText, drawn, EMPTY, refreshOnceSaved, type Answerable, type LineDuel, type LineState, type LineTools } from "@choosy/shared/duel-line";
import { campOf, type Camp } from "@choosy/shared/home-today";
import { withPreviews } from "@choosy/shared/previews";
import { HOME_TODAY } from "@choosy/shared/queries";

/** Even: the first song keeps the high corner, and who is with me the one that its cover frees. */
let made = 0;
const newId = () => (made += 2);

/**
 * The one duel that divides my friends. It is answered as any other, through the same box, but its card stays, with its result, all
 * day long.
 */
export class SplitLine implements Answerable {
  private tools: Pick<LineTools, "client" | "outbox" | "player" | "findPreview" | "showError">;
  private state: LineState = EMPTY;
  private listeners = new Set<() => void>();
  /** Of the answer given here. One given before the app was closed only has the name that the server gave it. */
  private key: string | null = null;
  private firstHeard: Camp | undefined;

  constructor(duel: DividingDuel, tools: SplitLine["tools"]) {
    this.tools = tools;
    const { track_a, track_b, playlist_id } = duel;
    this.show({ track_a, track_b, to: { playlist_id }, isPause: false, id: newId(), starts: drawn(), isAudible: false }, duel.chosen);
    void withPreviews(this.state.duel!, tools.findPreview).then(
      ({ track_a, track_b }) => this.set({ duel: { ...this.state.duel!, track_a, track_b, isAudible: true } }),
      () => undefined,
    );
  }

  get = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  private set(change: Partial<LineState>) {
    this.state = { ...this.state, ...change };
    this.listeners.forEach((listener) => listener());
  }
  private show(duel: LineDuel, verdict: Verdict | null) {
    this.set({ duel, outcome: verdict && { duel, key: this.key ?? "", verdict, change: null, before: null, after: null } });
  }

  /** While it is on screen. */
  open = () => {
    const { player, outbox, showError } = this.tools;
    const hear = () => {
      const { duel } = this.state;
      const heard = player.getPlayingTrackId();
      if (heard === null || this.firstHeard || !duel) return;
      this.firstHeard = heard === duel.track_a.track.track_id ? "A" : heard === duel.track_b.track.track_id ? "B" : undefined;
    };
    const ends = [
      player.subscribe(hear),
      outbox.subscribe({
        refused: (key, error) => {
          if (key !== this.key) return;
          this.forget();
          showError(error.message);
        },
      }),
    ];
    return () => ends.forEach((end) => end());
  };

  /** What the server knows: I may have answered on another device. What was done here since is ahead of it. */
  know = ({ chosen }: DividingDuel) => {
    const { duel, outcome } = this.state;
    if (this.key || !duel || (outcome ? campOf(outcome.verdict) : null) === chosen) return;
    this.show(chosen ? duel : { ...duel, id: newId() }, chosen);
  };

  decide = (verdict: Verdict) => {
    const { duel, outcome } = this.state;
    if (!duel || outcome) return;
    const { player, outbox } = this.tools;
    player.stop();
    this.key = outbox.add({ to: duel.to, track_a_id: duel.track_a.track.track_id, track_b_id: duel.track_b.track.track_id, result: verdict, first_heard: this.firstHeard });
    this.show(duel, verdict);
    this.tell(campOf(verdict));
    refreshOnceSaved(this.tools);
  };

  /** Nothing follows it. */
  goOn = () => undefined;

  /** `comparisonId`: for an answer that was not given here. */
  undo = async (comparisonId: number | null) => {
    const { duel } = this.state;
    const { outbox, showError } = this.tools;
    if (!duel) return;
    const key = this.key;
    if (key) outbox.undo(key, duel.to);
    else if (comparisonId !== null) {
      try {
        await api.undoResult(comparisonId);
      } catch (error) {
        return showError((error as Error).message);
      }
    } else return;
    this.forget();
    refreshOnceSaved(this.tools);
  };

  get isMine() {
    return this.key !== null;
  }

  private forget() {
    this.key = null;
    const { duel, outcome } = this.state;
    // Another card: the one that was answered keeps its winner whole.
    if (duel) this.show({ ...duel, id: newId(), undone: outcome?.verdict }, null);
    this.tell(null);
  }

  /** Kept with the answers of the server, so that it is still there after the app was closed, even without a network. */
  private tell(chosen: Camp | null) {
    const { client } = this.tools;
    void client.cancelQueries({ queryKey: HOME_TODAY });
    client.setQueriesData<HomeToday>({ queryKey: HOME_TODAY }, (today) =>
      today?.duel && this.state.duel && asText(today.duel) === asText(this.state.duel) ? { ...today, duel: { ...today.duel, chosen, comparison_id: null } } : today,
    );
  }
}
