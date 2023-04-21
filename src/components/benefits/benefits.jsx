import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import AddIcon from "@mui/icons-material/Add";
import { useState } from "react";

const Benefits = ({ title }) => {
  const [show, setShow] = useState(false);

  return (
    <div data-aos="zoom-in-up" data-aos-duration="2000" className="tw-flex tw-justify-between tw-gap-8 tw-bg-white tw-max-w-lg tw-text-dark tw-px-8 tw-py-4 tw-rounded-md tw-mb-4">
      <div className="tw-flex tw-gap-8">
        <span className="tw-text-tetiary">
          <div className="tw-h-8 tw-w-8 tw-bg-secondary tw-flex tw-items-center tw-justify-center tw-rounded">
            <CheckIcon />
          </div>
        </span>
        <article className="">
          <p className="tw-font-medium tw-text-sm md:tw-text-lg">{title}</p>
          <p className={`tw-text-xs md:tw-text-sm tw-mt-4 ${!show && "tw-hidden"}`}>
            Lorem ipsum dolor sit amet, consectetur adipiscing elit ut aliquam,
            purus sit amet luctus venenatis, lectus magna fringilla urna,
            porttitor
          </p>
        </article>
      </div>
      <span
        className="tw-cursor-pointer tw-text-tetiary"
        onClick={() => setShow(!show)}
      >
        {show ? <CloseIcon /> : <AddIcon />}
      </span>
    </div>
  );
};

export default Benefits;
