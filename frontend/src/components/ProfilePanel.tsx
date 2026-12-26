
import type { FormEvent } from 'react'

type ProfilePanelProps = {
  diet: string
  setDiet: (value: string) => void
  city: string
  setCity: (value: string) => void
  budget: string
  setBudget: (value: string) => void
  allergens: string[]
  toggleAllergen: (allergen: string) => void
  profileLoading: boolean
  token: string
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}

const allergenOptions = [
  'dairy',
  'gluten',
  'soy',
  'peanut',
  'tree_nut',
  'egg',
  'shellfish',
]

export default function ProfilePanel({
  diet,
  setDiet,
  city,
  setCity,
  budget,
  setBudget,
  allergens,
  toggleAllergen,
  profileLoading,
  token,
  onSubmit,
}: ProfilePanelProps) {
  return (
    <aside className="profile-panel" id="profile">
      <div className="panel-heading">
        <div>
          <span className="panel-icon">⚙️</span>
          <h3>Your food profile</h3>
        </div>
        <span className="small-label">PERSONALIZE</span>
      </div>

      <form onSubmit={onSubmit}>
        <label htmlFor="diet">Food preference</label>
        <select
          id="diet"
          value={diet}
          onChange={(event) => setDiet(event.target.value)}
        >
          <option value="veg">Vegetarian</option>
          <option value="jain">Jain</option>
          <option value="eggetarian">Eggetarian</option>
          <option value="nonveg">Non-vegetarian</option>
        </select>

        <label htmlFor="city">Your city</label>
        <input
          id="city"
          value={city}
          onChange={(event) => setCity(event.target.value)}
          placeholder="Enter your city"
          required
        />

        <label htmlFor="budget">Budget per order (₹)</label>
        <input
          id="budget"
          type="number"
          min="1"
          value={budget}
          onChange={(event) => setBudget(event.target.value)}
          required
        />

        <label>Allergies to avoid</label>
        <div className="allergen-list">
          {allergenOptions.map((allergen) => (
            <label className="allergen-option" key={allergen}>
              <input
                type="checkbox"
                checked={allergens.includes(allergen)}
                onChange={() => toggleAllergen(allergen)}
              />
              <span>{allergen.replace('_', ' ')}</span>
            </label>
          ))}
        </div>

        <button
          className="primary-button profile-submit"
          type="submit"
          disabled={profileLoading}
        >
          {profileLoading
            ? 'Creating profile...'
            : token
              ? 'Update my profile'
              : 'Create Profile'}
        </button>
      </form>

      <p className="privacy-note">
        🔒 Your food preferences help Genie filter unsuitable dishes.
      </p>
    </aside>
  )
}
