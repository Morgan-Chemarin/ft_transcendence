// Response DTOs doesn't need any validation decorator (@IsString etc.)
// Because it's never validated, it's created by us.

export class LoginResponseDTO {
  id: number;
  username: string;
  //   user: UserPublicDTO;
  accessToken: string; // Needed by the front to include Authorization header for API calls
  refreshToken: string; // Not in JSON but needed here to reach the controller (and creates HttpOnly cookie)
  message?: string;
}

// TODO: In user module
// A sub-DTO to keep things clean (Separation of Concerns)
// class UserPublicDTO {
//   id: number;
//   username: string;
// No email, no hash, no dates
// }
