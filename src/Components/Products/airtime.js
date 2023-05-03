import React, { useState, useContext, useEffect } from "react";
import { Container } from "reactstrap";
import { Buttons } from "../../Utils";
import { ModalComponents } from "..";
import { GlobalState } from "../../Data/Context";
import LoadMore, { BottomTab } from "../LoadMore";
import { TransactionDetails, TransactionsData } from "../Transactions";

const Airtime = () => {
  let [isOpen, setIsOpen] = useState(false),
    toggle = () => {
      setIsOpen(!isOpen);
    };
  let [stateData, setStateData] = useState(null);

  let {
    setStateName,
    // network,
    airtimes,
    buyServices,
    returnErrors,
    numberWithCommas,
    nairaSign,
    nairaSignNeutral,
    settings,
  } = useContext(GlobalState);
  useEffect(() => {
    setStateName("airtime history");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setStateData(settings?.settings);
  }, [settings?.settings]);

  const getCommission = (type, amount) => {
    switch (type) {
      case "MTN":
        return (stateData?.mtnCommission / 100) * amount;
      case "GLO":
        return (stateData?.gloCommission / 100) * amount;
      case "AIRTEL":
        return (stateData?.airtelCommission / 100) * amount;
      case "9MOBILE":
        return (stateData?.mobile9Commission / 100) * amount;
      default:
        return null;
    }
  };

  let init = {
      phone: "",
      amount: "",
      network: "",
    },
    [state, setState] = useState(init),
    [loading, setLoading] = useState(false),
    [submit, setSubmit] = useState(false),
    textChange =
      (name) =>
      ({ target: { value } }) => {
        setState({ ...state, [name]: value });
      },
    handleSubmit = async (e) => {
      e?.preventDefault();
      if (Number(state?.amount) < 100)
        return returnErrors({
          error: [
            {
              msg: `Amount cannot be less than ${nairaSignNeutral} 100`,
              param: "amount",
            },
          ],
        });
      setLoading(true);
      await buyServices("airtime", state);
      setLoading(false);
      setSubmit(true);
    },
    [buyActive, setBuyActive] = useState(0);

  useEffect(() => {
    if (airtimes?.isAdded && submit) {
      setIsOpen(false);
      setSubmit(false);
      setState(init);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [airtimes?.isAdded, submit]);

  return (
    <div className="bg-white aboutScreen">
      <Container className="py-5">
        <Buttons
          title={"buy airtime"}
          css="btn-primary1 text-capitalize py-3 px-4 px-lg-5"
          width={"w-25 w25"}
          onClick={toggle}
          style={{ borderRadius: "30px" }}
        />
        <AirtimeHistory />
      </Container>
      <ModalComponents title="buy airtime" isOpen={isOpen} back={toggle}>
        <div className="downH2 d-flex">
          {buyActive === 1 ? (
            <>
              <div className="w-100">
                <p className="text-capitalize border-bottom d-flex justify-content-between printOnlyNone">
                  <span>Network: </span>
                  <span className="fontInherit Lexend">
                    {state?.network}
                  </span>{" "}
                </p>
                <p className="text-capitalize border-bottom d-flex justify-content-between printOnlyNone">
                  <span>Amount: </span>
                  <span className="fontInherit Lexend">
                    {nairaSign}{" "}
                    {numberWithCommas(Number(state?.amount).toFixed(2))}
                  </span>{" "}
                </p>
                <p className="text-capitalize border-bottom d-flex justify-content-between printOnlyNone">
                  <span>Commission: </span>
                  <span className="fontInherit Lexend">
                    {nairaSign}{" "}
                    {numberWithCommas(
                      Number(
                        getCommission(state?.network, state?.amount)
                      ).toFixed(2)
                    )}
                  </span>{" "}
                </p>
                <p className="text-capitalize border-bottom d-flex justify-content-between printOnlyNone">
                  <span>Recipient number: </span>
                  <span className="fontInherit Lexend">
                    {state?.phone}
                  </span>{" "}
                </p>
                <div className="d-flex justify-content-end">
                  <Buttons
                    title={"back"}
                    css="btn-outline-primary1 text-capitalize"
                    width={"w-auto"}
                    onClick={() => {
                      setBuyActive(0);
                    }}
                  />
                </div>
                <Buttons
                  title={"buy"}
                  css="btn-primary1 text-capitalize py-3 px-4 px-lg-5 mx-auto"
                  loading={loading}
                  width={"w-50 w50"}
                  onClick={handleSubmit}
                  style={{ borderRadius: "30px" }}
                />
              </div>
            </>
          ) : (
            <form className="w-100">
              <div className="mb-4">
                <label htmlFor="Newtwork">Network</label>
                {/* <select
									className="form-control py-3 py-md-4 text-capitalize form-select"
									name="network"
									placeholder="Network"
									value={state?.network}
									onChange={textChange("network")}
									id="network">
									<option value="">select network</option>
									{network?.data?.map((item, i) => (
										<option value={item?.name} key={i}>
											{item?.name}
										</option>
									))}
								</select> */}
                <NetworkList
                  state={state?.network}
                  setState={(i) => {
                    setState({ ...state, network: i });
                  }}
                />
              </div>
              <div className="mb-4">
                <label htmlFor="value">Amount</label>
                <input
                  type={"number"}
                  placeholder="500"
                  className="form-control py-3"
                  value={state?.amount}
                  onChange={textChange("amount")}
                  min={0}
                />
              </div>
              <div className="mb-4">
                <label htmlFor="telephone">Phone number</label>
                <input
                  type={"tel"}
                  placeholder="08012345678"
                  className="form-control py-3"
                  value={state?.phone}
                  onChange={textChange("phone")}
                />
              </div>
              <Buttons
                title={"proceed"}
                css="btn-primary1 text-capitalize py-3 w-50 my-4 mx-auto"
                width={"w-50"}
                style={{ borderRadius: "30px" }}
                onClick={() => {
                  if (Number(state?.amount) < 100)
                    return returnErrors({
                      error: [
                        {
                          msg: `Amount cannot be less than ${nairaSignNeutral} 100`,
                          param: "amount",
                        },
                      ],
                    });
                  setBuyActive(1);
                }}
              />
            </form>
          )}
        </div>
      </ModalComponents>
    </div>
  );
};

export default Airtime;

const AirtimeHistory = () => {
  let { airtimes, getServicesHistory } = useContext(GlobalState);

  let [data, setData] = useState(null),
    [thisData, setThisData] = useState(null);

  useEffect(() => {
    setData(airtimes?.airtime);
  }, [airtimes?.airtime]);

  let [loading, setLoading] = useState(false);
  let handleLoadMore = async () => {
    setLoading(true);

    await getServicesHistory("airtime", {
      limit: Number(airtimes?.paginate?.nextPage * airtimes?.paginate?.limit),
    });
    setLoading(false);
  };

  if (!data) return;
  // console.log({ data });

  return (
    <div className="pb-5 my-5">
      {/* <div className="bland row mx-0 p-3 text-capitalize">
				<div className="col textTrunc fontReduce d-none d-md-flex">ID</div>
				<div className="col textTrunc fontReduce fw-bold Lexend">network</div>
				<div className="col textTrunc fontReduce fw-bold Lexend d-none d-md-flex">
					date
				</div>
				<div className="col textTrunc fontReduce fw-bold Lexend">Number</div>
				<div className="col textTrunc fontReduce fw-bold Lexend">amount</div>
				<div className="col textTrunc fontReduce fw-bold Lexend">status</div>
			</div>
			<div className="bg-white row mx-0">
				{data?.length === 0 ? (
					<></>
				) : (
					data?.map((item, index) => (
						<div key={index} className="row mx-0 py-3 border-bottom">
							<div className="col textTrunc fontReduce2 my-auto d-none d-md-flex">
								{item?.item_id}
							</div>
							<div className="col textTrunc fontReduce2 my-auto">
								{item?.properties?.network}
							</div>
							<div className="col textTrunc fontReduce2 my-auto d-none d-md-flex">
								{moment(item?.createdAt).format("L")}
							</div>
							<div className="col textTrunc fontReduce2 my-auto">
								{item?.properties?.phone}
							</div>
							<div className="col textTrunc fontReduce2 my-auto">
								{numberWithCommas(item?.properties?.amount)}
							</div>
							<div
								className={`col textTrunc fontReduce2 text-capitalize my-auto ${
									item?.status ? "text-success" : "text-danger"
								}`}>
								{item?.statusText}
							</div>
						</div>
					))
				)}
			</div> */}
      <TransactionsData
        state={data}
        setState={setData}
        setThisData={setThisData}
        type={"airtime"}
        criteria={
          {
            // id: params?.step,
          }
        }
      />
      <TransactionDetails
        thisData={thisData}
        setThisData={setThisData}
        type={"airtime"}
        criteria={
          {
            // id: params?.step,
          }
        }
      />
      <BottomTab state={data} paginate={airtimes?.paginate} />
      <LoadMore
        next={airtimes?.paginate?.next}
        handleLoadMore={handleLoadMore}
        loading={loading}
      />
    </div>
  );
};

export const NetworkList = ({ state, setState }) => {
  let { network } = useContext(GlobalState);
  return (
    <div className="row mx-0">
      {network?.data?.map((item, i) => (
        <div
          className="col p-2"
          onClick={setState ? () => setState(item?.name) : () => {}}
          key={i}
        >
          <div
            style={{
              height: "3rem",
              width: "3rem",
            }}
            className={`rounded d-flex ${
              state === item?.name
                ? "borderColor borderColor2 list-group-item-primary"
                : ""
            }`}
          >
            <img
              src={item?.image?.url}
              alt={item?.image?.name}
              className="img-fluid imgFluid h-75 m-auto"
            />
          </div>
        </div>
      ))}
    </div>
  );
};

export const NetworkList2 = ({ state }) => {
  let { network } = useContext(GlobalState);
  return (
    <div
      style={{
        height: "5rem",
        width: "5rem",
      }}
      className={`rounded d-flex`}
    >
      <img
        src={network?.data?.find?.((item) => state === item?.name)?.image?.url}
        alt={network?.data?.find?.((item) => state === item?.name)?.image?.name}
        className="img-fluid imgFluid h-75 w-75 m-auto"
      />
    </div>
  );
};

export const DataNetworkList = ({ state, setState }) => {
  let { data } = useContext(GlobalState);
  return (
    <div className="row mx-0">
      {[...new Set(data?.dataToBuy?.map((item) => item?.category?.name))]
        ?.sort()
        ?.reverse()
        ?.map((item, i) => (
          <DataLister setState={setState} state={state} item={item} key={i} />
        ))}
    </div>
  );
};

let DataLister = ({ item, setState, state }) => {
  let { network } = useContext(GlobalState),
    [list, setList] = useState(null);

  useEffect(() => {
    setList(
      network?.data?.find((i) =>
        item?.toLowerCase()?.includes(i?.name?.toLowerCase())
      )
    );
  }, [item, network]);

  if (!list) return;

  return (
    <div className="col p-2" onClick={() => setState(item)}>
      <div
        style={{
          height: "5rem",
          width: "5rem",
        }}
        className={`rounded d-flex ${
          state === item
            ? "borderColor borderColor2 list-group-item-primary"
            : ""
        }`}
      >
        <img
          src={list?.image?.url}
          alt={list?.image?.name}
          className="img-fluid imgFluid h-75 w-75 m-auto"
        />
      </div>
      {item && <p className="Lexend text-uppercase">{item}</p>}
    </div>
  );
};
