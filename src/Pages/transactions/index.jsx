import React, { useState } from "react";
import { Container } from "reactstrap";
import TransactionsFolder, { TopFolder } from "../../Components/Transactions";

const MainTransactions = () => {
	let [active, setActive] = useState(0),
	[subActive,setSubActive]=useState(0)
	return (
		<div className="bg-white">
			<Container>
				<div className="btn-group w-100 py-3">
					<button
						className={`btn py-3 text-capitalize fw-bold ${
							active === 0 ? "border-bottom textColor" : ""
						} rounded-0`}
						onClick={() => setActive(0)}>
						general transactions
					</button>
					<button
						className={`btn py-3 text-capitalize fw-bold ${
							active === 1 ? "border-bottom textColor" : ""
						} rounded-0`}
						onClick={() => setActive(1)}>
						my transactions
					</button>
				</div>
				<TopFolder active={active} setSubActive={setSubActive} />
				{/* <Link
				to={`/transactions/add`}
				style={{ borderRadius: "30px" }}
				className="btn-primary1 text-capitalize py-3 px-4 px-lg-5 my-4 btn">
				Add new transaction
			</Link> */}
				<TransactionsFolder active={active} subActive={subActive} />
			</Container>
		</div>
	);
};

export default MainTransactions;
