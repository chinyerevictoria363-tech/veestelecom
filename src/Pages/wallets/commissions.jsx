import React, { useContext, useEffect, useState } from "react";
import { GlobalState } from "../../Data/Context";
import { Container } from "reactstrap";
import { BonusCommission } from "../../Components/Wallets";

const Commissions = () => {
	let { setStateName } = useContext(GlobalState),
		[active, setActive] = useState(0),
		tabControl = ["My Commission history", "general commission history"];
	useEffect(() => {
		setStateName(tabControl[active]);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [active]);

	return (
		<div className="bg-white aboutScreen">
			<Container className="py-3 py-md-5">
				<h5 className="Lexend text-capitalize">{tabControl[active]}</h5>
				<div className="btn-group w-100 py-3">
					{tabControl?.map((item, i) => (
						<button
							key={i}
							className={`btn py-3 text-capitalize fw-bold ${
								active === i ? "border-bottom textColor" : ""
							} rounded-0`}
							onClick={() => setActive(i)}>
							{item}
						</button>
					))}
				</div>
				<BonusCommission general={active === 1} />
			</Container>{" "}
		</div>
	);
};

export default Commissions;
