import React, { useContext, useEffect } from "react";
import { Container } from "reactstrap";
import { GlobalState } from "../../Data/Context";

const ManageWallet = () => {
	let { setStateName, numberWithCommas, wallet, nairaSign } =
		useContext(GlobalState);
	useEffect(() => {
		setStateName("General Wallet");
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);
	return (
		<div className="bg-white aboutScreen">
			<Container className="py-5">
				<div className="rounded20 walletDiv p-3 px-md-5 mb-3">
					<div className="d-md-flex align-items-center h-100">
						<div className="px-3 text-dark h-100 py-3 py-md-5">
							<h3 className="fontReduceMini">Total Wallet balance</h3>
							<h1 className={`fw-bold text3 textMini`}>
								{nairaSign}{" "}
								{wallet?.wallet_details?.general?.wallet
									? numberWithCommas(
											Number(wallet?.wallet_details?.general?.wallet).toFixed(2)
									  )
									: 0}
							</h1>
							<h3 className="fontReduceMini mt-2">Total Commission balance</h3>
							<h1 className={`fw-bold text3 textMini`}>
								{nairaSign}{" "}
								{wallet?.wallet_details?.general?.commission
									? numberWithCommas(
											Number(
												wallet?.wallet_details?.general?.commission
											).toFixed(2)
									  )
									: 0}
							</h1>
							<h3 className="fontReduceMini mt-2">Total Bonus balance</h3>
							<h1 className={`fw-bold text3 textMini`}>
								{nairaSign}{" "}
								{wallet?.wallet_details?.general?.bonus
									? numberWithCommas(
											Number(wallet?.wallet_details?.general?.bonus).toFixed(2)
									  )
									: 0}
							</h1>
						</div>
					</div>
				</div>
			</Container>
		</div>
	);
};

export default ManageWallet;
