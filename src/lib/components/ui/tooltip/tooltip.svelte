<script lang="ts">
	import { Tooltip as TooltipPrimitive } from "bits-ui";

	// The generic (typed payload) variant of RootProps needs a newer bits-ui; the plain props
	// cover everything this app uses.
	let { open = $bindable(false), ...restProps }: TooltipPrimitive.RootProps = $props();
</script>

<TooltipPrimitive.Root bind:open {...restProps} />
