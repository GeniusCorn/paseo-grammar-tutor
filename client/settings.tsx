import { usePaseo, useSettings } from "@getpaseo/plugin/client";
import {
  SettingsCard,
  SettingsInput,
  SettingsRow,
  SettingsSection,
  SettingsSelect,
} from "@getpaseo/plugin/client/ui";
import { useEffect, useState } from "react";
import { tutorSettings, type TutorSettings } from "../shared/settings.js";

const THINKING = [
  { label: "low", value: "low" },
  { label: "medium", value: "medium" },
  { label: "high", value: "high" },
  { label: "max", value: "max" },
];

const NOTES = ["1", "2", "3", "4", "5"].map((value) => ({ label: value, value }));

const DEFAULTS_HINT =
  "Defaults follow this machine's current session model. Model and thinking apply to the background reviewer, not to the agent you are talking to.";

type ModelOption = { label: string; value: string };

export function TutorSettingsScreen() {
  const state = useSettings(tutorSettings);
  const paseo = usePaseo();
  const [models, setModels] = useState<ModelOption[] | null>(null);

  useEffect(() => {
    let live = true;
    paseo.providers
      .listModels("pi")
      .then((result) => {
        if (!live) return;
        const list = (result.models ?? []).map((model) => ({ label: model.label, value: `pi/${model.id}` }));
        setModels(list.length > 0 ? list : null);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [paseo]);

  if (state.status === "loading") return null;
  if (state.status !== "ready") {
    return (
      <SettingsSection title="Tutor">
        <SettingsCard>
          <SettingsRow label="Settings" error={state.error} />
        </SettingsCard>
      </SettingsSection>
    );
  }

  const values = state.values;
  const save = (patch: Partial<TutorSettings>) => {
    void state.save({ ...values, ...patch }, state.revision);
  };

  const modelOptions: ModelOption[] | null = models
    ? models.some((option) => option.value === values.model)
      ? models
      : [{ label: values.model, value: values.model }, ...models]
    : null;

  return (
    <SettingsSection title="Tutor">
      <SettingsCard>
        <SettingsInput
          label="Native language"
          initialValue={values.nativeLang}
          onChangeText={(text) => save({ nativeLang: text })}
        />
        <SettingsInput
          label="Target language"
          initialValue={values.targetLang}
          onChangeText={(text) => save({ targetLang: text })}
        />
        {modelOptions ? (
          <SettingsSelect
            label="Model"
            value={values.model}
            options={modelOptions}
            onValueChange={(value) => save({ model: value })}
          />
        ) : (
          <SettingsInput
            label="Model"
            placeholder="pi/provider/model"
            initialValue={values.model}
            onChangeText={(text) => save({ model: text })}
          />
        )}
        <SettingsSelect
          label="Thinking"
          value={values.thinking}
          options={THINKING}
          onValueChange={(value) => save({ thinking: value })}
        />
        <SettingsSelect
          label="Max notes per message"
          value={String(values.maxNotes)}
          options={NOTES}
          onValueChange={(value) => save({ maxNotes: Number(value) })}
        />
        <SettingsRow label="Defaults" hint={DEFAULTS_HINT} />
      </SettingsCard>
    </SettingsSection>
  );
}
