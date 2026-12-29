<script lang="ts">
  import { PianoKeysIcon } from 'phosphor-svelte';
  import Button from '../../lib/components/Button.svelte';
  import { describeTrigger } from '../../lib/engine/midi';
  import type { MidiTrigger, StatusState } from '../../lib/engine/types';
  import MeterReadings from '../levels/MeterReadings.svelte';
  import type { StatusMeters } from '../levels/meterHold.svelte';
  import StatusSlideout from './StatusSlideout.svelte';

  /** The IN and OUT meters' slideout: every reading for both, and Hold, which
      remembers the levels now and shows how far the live ones move from them. */
  interface Props {
    status: StatusState;
    meters: StatusMeters;
    midiBinding: MidiTrigger | undefined;
    midiLearning: boolean;
    onMidiLearnToggle: () => void;
    onMidiClear: () => void;
  }

  let { status, meters, midiBinding, midiLearning, onMidiLearnToggle, onMidiClear }: Props =
    $props();

  const sides = $derived([
    {
      label: 'IN',
      reading: status.inputMeter,
      memory: meters.input,
      gainDb: status.inputGainDb,
    },
    {
      label: 'OUT',
      reading: status.outputMeter,
      memory: meters.output,
      gainDb: status.outputGainDb,
    },
  ]);
  const holding = $derived(meters.holding);
</script>

<StatusSlideout class="w-max">
  <MeterReadings meters={sides} {holding} />

  <div class="my-[.2rem] h-px bg-ink/10"></div>

  <div class="flex items-center justify-end gap-2 py-[.1rem]">
    <Button size="sm" onclick={() => meters.resetPeaks()}>Reset peaks</Button>
    <Button
      size="sm"
      tone={holding ? 'accent' : 'neutral'}
      aria-pressed={holding}
      onclick={() => meters.toggleHold(status)}
      tip={holding
        ? 'Forget the held levels'
        : 'Remember these levels and show the difference from them'}
      tipPlacement="top">{holding ? 'Clear hold' : 'Hold'}</Button
    >
    <Button
      size="sm"
      tone={midiLearning ? 'accent' : 'neutral'}
      learn={midiLearning ? 'armed' : midiBinding ? 'bound' : 'off'}
      aria-pressed={midiLearning}
      aria-label={midiBinding ? "Clear Hold's MIDI binding" : 'Learn a MIDI trigger for Hold'}
      onclick={() => (midiBinding ? onMidiClear() : onMidiLearnToggle())}
      tip={midiBinding
        ? 'Click to clear Hold’s MIDI trigger'
        : midiLearning
          ? 'Listening — press a switch'
          : 'Click, then press the switch that should hold the levels'}
      tipPlacement="top"
    >
      <PianoKeysIcon size={14} weight={midiBinding ? 'fill' : 'regular'} aria-hidden="true" />
      <span role="status"
        >{midiBinding
          ? describeTrigger(midiBinding)
          : midiLearning
            ? 'Press a switch'
            : 'MIDI learn'}</span
      >
    </Button>
  </div>
</StatusSlideout>
