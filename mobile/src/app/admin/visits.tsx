import type { AdminVisitShare } from "@choosy/shared/api";
import { adminOriginsQuery, adminVisitsQuery } from "@choosy/shared/queries";
import { StyleSheet, View } from "react-native";
import { Answer } from "@/admin/answer";
import { Days } from "@/admin/days";
import { FigureLine } from "@/admin/figures";
import { AdminPage, Period, usePeriod } from "@/admin/page";
import { largest, shareOf, Shares } from "@/admin/shares";
import { Group } from "@/design/group";
import { Part } from "@/design/part";
import { SIDE } from "@/design/theme";
import { Words } from "@/design/words";

/** The letters of a country as its flag, then themselves: Hermes, the engine of the phones, does not know the names. */
const countryOf = (code: string) => (/^[A-Z]{2}$/.test(code) ? `${String.fromCodePoint(...[...code].map((letter) => 0x1f1a5 + letter.charCodeAt(0)))} ${code}` : code || "Unknown");
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const toShares = (shares: AdminVisitShare[], nameOf: (name: string) => string) => largest(shares.map(({ name, visitors }) => ({ name: nameOf(name), value: visitors })));

/** Who opened the app and the site, as counted here, then everyone who saw the site, as Vercel counts them. */
export default function Visits() {
  const days = usePeriod();
  return (
    <AdminPage title="Visits">
      <Period />
      <Answer query={adminOriginsQuery(days)}>
        {({ people, by_app, by_site, countries, devices }) => {
          const whole = by_app + by_site;
          const share = (n: number) => shareOf(n, whole);
          return (
            <>
              <Group note="Each person counts once a day, with or without an account, by the first device they open.">
                <FigureLine name="visits" figure={people} />
                <FigureLine name="by_app" figure={by_app} detail={share(by_app)} />
                <FigureLine name="by_site" figure={by_site} detail={share(by_site)} />
              </Group>
              <Shares title="Countries" of={whole} shares={largest(countries.map(({ name, people: n }) => ({ name: countryOf(name), value: n, detail: share(n) })))} />
              <Shares
                title="Devices"
                of={whole}
                shares={devices.flatMap(({ name, people: n, models }) => [
                  { name: name || "Unknown", value: n, detail: share(n) },
                  ...(models.some((model) => model.name) ? models.map((model) => ({ name: model.name || "Model not told", value: model.people, detail: share(model.people), isInside: true })) : []),
                ])}
              />
            </>
          );
        }}
      </Answer>
      <Part title="Everyone who saw the site">
        <Answer query={adminVisitsQuery(days)}>
          {(data) =>
            !data.is_connected ? (
              <Words quiet style={styles.words}>
                Visits are counted by Vercel. To see them here, give the server a Vercel token, in ANALYTICS_TOKEN.
              </Words>
            ) : (
              <>
                {data.days.length > 0 && <Days key={days} days={data.days.map(({ day, visitors }) => ({ day, value: visitors }))} />}
                <View style={styles.words}>
                  <Words kind="small" quiet>
                    Visitors, with or without an account. Vercel keeps the last 30 days only.
                  </Words>
                </View>
                <Shares title="Where they come from" shares={toShares(data.sources, (name) => name || "Directly, or unknown")} />
                <Shares title="Their countries" shares={toShares(data.countries, countryOf)} />
                <Shares title="Their devices" shares={toShares(data.devices, (name) => capital(name) || "Unknown")} />
                <Shares title="Pages" shares={toShares(data.pages, (name) => name || "Unknown")} />
              </>
            )
          }
        </Answer>
      </Part>
    </AdminPage>
  );
}

const styles = StyleSheet.create({ words: { paddingTop: 12, paddingHorizontal: SIDE } });
