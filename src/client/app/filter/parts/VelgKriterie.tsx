import { BodyLong, Button, Label, UNSAFE_Combobox } from '@navikt/ds-react';
import AppContext from 'app/AppContext';
import { FilterContext } from 'filter/FilterContext';
import type { IdentifiedFeltverdiOppgavefilter } from 'filter/filterFrontendTypes';
import { type Oppgavefelt, type Oppgavefilter, Synlighet } from 'filter/filterTsTypes';
import { type QueryFunction, removeFilter, updateFilter } from 'filter/queryUtils';
import { COMBOBOX_SEPARATOR_VALUE, comboboxSeparatorStyle, OPERATORS } from 'filter/utils';
import { useContext, useMemo, useState } from 'react';

type ComboboxOption = {
	label: string;
	value: string;
};

interface Props {
	oppgavefilter: IdentifiedFeltverdiOppgavefilter;
	addGruppeOperation: QueryFunction;
	paakrevdeKoder: string[];
	readOnlyKoder: string[];
}

const VelgKriterie = ({ oppgavefilter, addGruppeOperation, paakrevdeKoder = [], readOnlyKoder }: Props) => {
	const { updateQuery, errors } = useContext(FilterContext);
	const { felter } = useContext(AppContext);
	const [valgtKriterie, setValgtKriterie] = useState<Oppgavefelt | '__gruppe'>();
	const [fritekst, setFritekst] = useState('');
	const [klikketLeggTilUtenÅVelgeKriterie, setKlikketLeggTilUtenÅVelgeKriterie] = useState(false);
	// error fra modellen
	const errorMessage =
		klikketLeggTilUtenÅVelgeKriterie && !valgtKriterie
			? 'Du må velge et kriterie'
			: errors.find((e) => e._nodeId === oppgavefilter._nodeId && e.felt === 'kode')?.message;

	const kriterierSomKanVelges = useMemo(
		() => (paakrevdeKoder.length > 0 ? felter.filter((kriterie) => !paakrevdeKoder.includes(kriterie.kode)) : felter),
		[felter, paakrevdeKoder],
	);

	// Avledet direkte fra kriterierSomKanVelges. Lå tidligere i state satt fra en useEffect,
	// noe som ga en ekstra render med tom liste før optionene kom på plass.
	const options = useMemo<ComboboxOption[]>(() => {
		const primærvalg = kriterierSomKanVelges?.filter((v) => v.synlighet === Synlighet.OverStreken);
		const avanserteValg = kriterierSomKanVelges?.filter((v) => v.synlighet === Synlighet.UnderStreken);

		const optionsList = primærvalg.map((v) => ({ value: v.kode, label: v.visningsnavn }));
		if (avanserteValg?.length > 0) {
			optionsList.push({ value: COMBOBOX_SEPARATOR_VALUE, label: '' });
			optionsList.push(...avanserteValg.map((v) => ({ value: v.kode, label: v.visningsnavn })));
		}
		optionsList.push({ label: 'Gruppe', value: '__gruppe' });
		return optionsList;
	}, [kriterierSomKanVelges]);

	const handleSelect = (value: string) => {
		if (value === COMBOBOX_SEPARATOR_VALUE) return;
		if (value === '__gruppe') {
			setValgtKriterie(value);
			return;
		}

		const kriterie = kriterierSomKanVelges.find((k) => k.kode === value);
		setValgtKriterie(kriterie);
	};

	const leggTil = (kriterie: Oppgavefelt | string) => {
		if (!kriterie) {
			setKlikketLeggTilUtenÅVelgeKriterie(true);
			return;
		}

		if (typeof kriterie === 'string') {
			if (kriterie === '__gruppe') {
				const operations = [removeFilter(oppgavefilter._nodeId), addGruppeOperation];
				updateQuery(operations);
				return;
			}
			return;
		}

		const { område, kode, verdiforklaringer } = kriterie;

		const updateData: Partial<Oppgavefilter> = { område, kode, verdi: undefined };
		if (readOnlyKoder.includes(kode) && verdiforklaringer?.length === 1) {
			updateData.operator = OPERATORS.IN;
			updateData.verdi = [verdiforklaringer[0].verdi];
		}
		updateQuery([updateFilter(oppgavefilter._nodeId, updateData)]);
	};

	return (
		<div className="flex gap-7 border-dashed border-[1px] border-ax-bg-accent-strong rounded-sm pt-4 pr-7 pb-5 pl-4">
			<div className="basis-5/12 velgKriterie">
				<style>{comboboxSeparatorStyle('velgKriterie')}</style>
				<UNSAFE_Combobox
					label="Velg kriterie:"
					size="small"
					value={fritekst}
					onChange={setFritekst}
					onToggleSelected={handleSelect}
					options={options}
					error={errorMessage}
				/>
				<div className="flex gap-4 mt-4">
					<Button variant="primary" size="small" onClick={() => leggTil(valgtKriterie)}>
						Legg til
					</Button>
					<Button variant="secondary" size="small" onClick={() => updateQuery([removeFilter(oppgavefilter._nodeId)])}>
						Avbryt
					</Button>
				</div>
			</div>
			{valgtKriterie !== '__gruppe' && valgtKriterie?.beskrivelse && (
				<div className="mt-[-0.125rem]">
					<Label size="small">Beskrivelse:</Label>
					<BodyLong className="mt-1" size="small">
						{valgtKriterie.beskrivelse}
					</BodyLong>
				</div>
			)}
		</div>
	);
};

export default VelgKriterie;
