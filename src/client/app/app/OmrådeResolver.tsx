import { BodyShort, Box, Button, Heading, LocalAlert, VStack } from '@navikt/ds-react';
import { useInnloggetBrukersOmråder } from 'fleromrade/api/områdeQueries';
import { OmrådeProvider } from 'fleromrade/OmrådeContext';
import { basisstiForOmråde, type Område, områdenavn } from 'fleromrade/områder';
import { type FunctionComponent, type ReactElement, useEffect } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';

interface OwnProps {
	/** Skallet for områdene. Rendres med området i konteksten. */
	fleromrade: ReactElement;
}

const k9Sti = basisstiForOmråde.K9;
const aktivitetspengerSti = basisstiForOmråde.AKTIVITETSPENGER;
const ungdomsprogramytelsenSti = basisstiForOmråde.UNGDOMSPROGRAMYTELSEN;
const gammelAktivitetspengerSti = '/akt';
const områdevelgerSti = '/velg-omrade';

const harPrefiks = (sti: string, prefiks: string) => sti === prefiks || sti.startsWith(`${prefiks}/`);

const tittelForSti = (sti: string) => {
	if (harPrefiks(sti, aktivitetspengerSti)) return områdenavn.AKTIVITETSPENGER;
	if (harPrefiks(sti, ungdomsprogramytelsenSti)) return områdenavn.UNGDOMSPROGRAMYTELSEN;
	return 'K9 LOS';
};

const Side = ({ children }: { children: ReactElement }) => (
	<Box as="main" padding={{ xs: 'space-16', md: 'space-40' }}>
		<Box maxWidth="36rem" marginInline="auto">
			{children}
		</Box>
	</Box>
);

const IngenTilgang = () => (
	<Side>
		<LocalAlert status="warning">
			<LocalAlert.Header>
				<LocalAlert.Title>Du har ikke tilgang til systemet</LocalAlert.Title>
			</LocalAlert.Header>
			<LocalAlert.Content>Kontakt brukerstøtte hvis du skal ha tilgang.</LocalAlert.Content>
		</LocalAlert>
	</Side>
);

const OmrådeResolver: FunctionComponent<OwnProps> = ({ fleromrade }) => {
	const { data: områder, isPending, isError, refetch } = useInnloggetBrukersOmråder();
	const { pathname, search, hash } = useLocation();
	const navigate = useNavigate();

	useEffect(() => {
		document.title = tittelForSti(pathname);
	}, [pathname]);

	if (isPending) {
		return null;
	}

	if (isError) {
		return (
			<Side>
				<VStack gap="space-16">
					<LocalAlert status="error">
						<LocalAlert.Header>
							<LocalAlert.Title>Kunne ikke hente tilgangene dine</LocalAlert.Title>
						</LocalAlert.Header>
						<LocalAlert.Content>Prøv på nytt. Last siden på nytt hvis problemet fortsetter.</LocalAlert.Content>
					</LocalAlert>
					<Button variant="secondary" onClick={() => refetch()}>
						Prøv på nytt
					</Button>
				</VStack>
			</Side>
		);
	}

	const valg: Område[] = [];
	if (områder.includes('K9')) valg.push('K9');
	if (områder.includes('AKTIVITETSPENGER')) valg.push('AKTIVITETSPENGER');
	if (områder.includes('UNGDOMSPROGRAMYTELSEN')) valg.push('UNGDOMSPROGRAMYTELSEN');

	if (valg.length === 0) return <IngenTilgang />;

	const kanBytteOmråde = valg.length > 1;

	if (harPrefiks(pathname, gammelAktivitetspengerSti)) {
		return (
			<Navigate
				replace
				to={{ pathname: `${aktivitetspengerSti}${pathname.slice(gammelAktivitetspengerSti.length)}`, search, hash }}
			/>
		);
	}

	// Andre systemer lenker til rota (f.eks. `/?sok=...`) uten å kjenne til områdeprefiksene.
	// Sti, query og hash må derfor overleve både områdevelgeren og den automatiske redirecten.
	const tilOmråde = (målsti: string) => ({
		pathname: `${målsti}${pathname === '/' || pathname === områdevelgerSti ? '' : pathname}`,
		search,
		hash,
	});

	if (harPrefiks(pathname, k9Sti)) {
		return valg.includes('K9') ? (
			<OmrådeProvider område="K9" kanBytteOmråde={kanBytteOmråde}>
				{fleromrade}
			</OmrådeProvider>
		) : (
			<IngenTilgang />
		);
	}
	if (harPrefiks(pathname, aktivitetspengerSti)) {
		return valg.includes('AKTIVITETSPENGER') ? (
			<OmrådeProvider område="AKTIVITETSPENGER" kanBytteOmråde={kanBytteOmråde}>
				{fleromrade}
			</OmrådeProvider>
		) : (
			<IngenTilgang />
		);
	}
	if (harPrefiks(pathname, ungdomsprogramytelsenSti)) {
		return valg.includes('UNGDOMSPROGRAMYTELSEN') ? (
			<OmrådeProvider område="UNGDOMSPROGRAMYTELSEN" kanBytteOmråde={kanBytteOmråde}>
				{fleromrade}
			</OmrådeProvider>
		) : (
			<IngenTilgang />
		);
	}

	if (kanBytteOmråde) {
		return (
			<Side>
				<VStack gap="space-24">
					<VStack gap="space-8">
						<Heading level="1" size="large">
							Velg område
						</Heading>
						<BodyShort>Velg hvilket område du skal arbeide med.</BodyShort>
					</VStack>
					<VStack align="start" gap="space-12">
						{valg.includes('K9') && (
							<Button variant="secondary" onClick={() => navigate(tilOmråde(k9Sti))}>
								{områdenavn.K9}
							</Button>
						)}
						{valg.includes('AKTIVITETSPENGER') && (
							<Button variant="secondary" onClick={() => navigate(tilOmråde(aktivitetspengerSti))}>
								{områdenavn.AKTIVITETSPENGER}
							</Button>
						)}
						{valg.includes('UNGDOMSPROGRAMYTELSEN') && (
							<Button variant="secondary" onClick={() => navigate(tilOmråde(ungdomsprogramytelsenSti))}>
								{områdenavn.UNGDOMSPROGRAMYTELSEN}
							</Button>
						)}
					</VStack>
				</VStack>
			</Side>
		);
	}

	return <Navigate replace to={tilOmråde(basisstiForOmråde[valg[0]])} />;
};

export default OmrådeResolver;
