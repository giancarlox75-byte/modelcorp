import { profileFields, type Profile } from "@/config/checkup";

export const ProfileFields = ({ profile }: { profile: Profile }) => (
  <>
    {profileFields.map(([key, label]) => (
      <div className="field" key={key}>
        <label htmlFor={key}>{label}</label>
        <input id={key} name={key} defaultValue={profile[key] ?? ""} maxLength={300} />
      </div>
    ))}
  </>
);
