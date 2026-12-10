import { Select } from '@navikt/ds-react';
import { FilterContext } from 'filter/FilterContext';
import { addSortering, resetSortering } from 'filter/queryUtils';
import type React from 'react';
import { useContext } from 'react';
import { finnSorteringsvalg, type Sorteringsvalg, sorteringsverdi } from './sorteringUtils';

interface Props {
	alternativer: readonly Sorteringsvalg[];
	feilmelding?: string;
}

const EnkelSortering = ({ alternativer, feilmelding }: Props) => {
	const { oppgaveQuery, updateQuery } = useContext(FilterContext);
	const valgt = finnSorteringsvalg(oppgaveQuery.order, alternativer);

	const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
		const alternativ = alternativer.find(({ select }) => sorteringsverdi(select) === e.target.value);
		if (alternativ) {
			updateQuery([resetSortering(), addSortering({ type: 'enkel', ...alternativ.select })]);
		}
	};

	return (
		<Select
			label="Sortering:"
			size="small"
			onChange={handleChange}
			value={valgt ? sorteringsverdi(valgt.select) : ''}
			error={feilmelding}
		>
			<option value="" disabled hidden>
				Velg sortering
			</option>
			{alternativer.map(({ visningstekst, select }) => {
				const verdi = sorteringsverdi(select);
				return (
					<option key={verdi} value={verdi}>
						{visningstekst}
					</option>
				);
			})}
		</Select>
	);
};

export default EnkelSortering;
