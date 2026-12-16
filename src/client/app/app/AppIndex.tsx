import { ApmErrorBoundary } from '@nais/apm/react';
import { Alert } from '@navikt/ds-react';
import OmrådeApp from 'fleromrade/OmrådeApp';
import type { FunctionComponent } from 'react';
import '../../styles/global.css';
import OmrådeResolver from './OmrådeResolver';

/**
 * Toppkomponenten i applikasjonen. Velger område ut fra stien og brukerens tilganger.
 */
const AppIndex: FunctionComponent = () => (
	// Fanger og rapporterer feil i resolveren. OmrådeApp har sin egen grense rundt sideinnholdet.
	<ApmErrorBoundary
		fingerprint="app-root"
		fallback={
			<div className="m-5">
				<Alert variant="error">Det oppstod en teknisk feil. Last siden på nytt.</Alert>
			</div>
		}
	>
		<OmrådeResolver fleromrade={<OmrådeApp />} />
	</ApmErrorBoundary>
);

export default AppIndex;
