import type { PluginTimelineItemProps } from "@getpaseo/plugin/client";
import { useMemo } from "react";
import { Text, View } from "react-native";
import type { CardData } from "../shared/review.js";

export function TutorCard({ item, theme, layout }: PluginTimelineItemProps<CardData>) {
  const styles = useMemo(
    () => ({
      card: {
        borderLeftWidth: 2,
        borderLeftColor: theme.colors.accent,
        backgroundColor: theme.colors.surface1,
        borderRadius: 10,
        paddingVertical: 10,
        paddingHorizontal: 12,
        marginVertical: 4,
        marginLeft: layout.compact ? 0 : 24,
        gap: 8,
        maxWidth: "100%" as const,
      },
      tag: {
        color: theme.colors.foregroundMuted,
        fontSize: 11,
        textTransform: "uppercase" as const,
        letterSpacing: 0.4,
      },
      pending: {
        color: theme.colors.foregroundMuted,
        fontSize: 13,
        fontStyle: "italic" as const,
      },
      ok: { color: theme.colors.statusSuccess, fontSize: 14, fontWeight: "600" as const },
      summary: { color: theme.colors.foreground, fontSize: 14, fontWeight: "600" as const },
      note: { gap: 3 },
      diff: { flexDirection: "row" as const, flexWrap: "wrap" as const, gap: 6 },
      span: { color: theme.colors.statusDanger, fontSize: 14 },
      arrow: { color: theme.colors.foregroundMuted, fontSize: 14 },
      suggestion: { color: theme.colors.foreground, fontSize: 14 },
      why: { color: theme.colors.foregroundMuted, fontSize: 13 },
      message: { color: theme.colors.foregroundMuted, fontSize: 13 },
      footer: { color: theme.colors.foregroundMuted, fontSize: 11 },
    }),
    [theme, layout.compact],
  );

  const { phase, review, message, model, thinking } = item.data;

  return (
    <View style={styles.card}>
      <Text style={styles.tag}>tutor</Text>
      {phase === "pending" ? <Text style={styles.pending}>Checking your English…</Text> : null}
      {phase === "error" ? <Text style={styles.message}>{message}</Text> : null}
      {phase === "done" && review ? (
        review.verdict === "ok" ? (
          <Text style={styles.ok}>✓ {review.summary}</Text>
        ) : (
          <View style={{ gap: 8 }}>
            <Text style={styles.summary}>{review.summary}</Text>
            {review.errors.map((error, index) => (
              <View key={index} style={styles.note}>
                <View style={styles.diff}>
                  <Text style={styles.span}>{error.span}</Text>
                  <Text style={styles.arrow}>→</Text>
                  <Text style={styles.suggestion}>{error.suggestion}</Text>
                </View>
                <Text style={styles.why}>
                  {error.type} · {error.severity} · {error.why}
                </Text>
              </View>
            ))}
          </View>
        )
      ) : null}
      <Text style={styles.footer}>
        {model} · thinking {thinking ?? "default"}
      </Text>
    </View>
  );
}
