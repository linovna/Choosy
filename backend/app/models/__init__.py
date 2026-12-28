from app.models import playlist_stats  # noqa: E402, F401, I001  (adds computed columns to Playlist)
from app.models.activity import Activity, DeezerOpening, Origin, PastDay
from app.models.album import Album
from app.models.album_ranking import AlbumRanking
from app.models.app_user import AppUser
from app.models.apple_account import AppleAccount
from app.models.block import Block
from app.models.comparison import Comparison
from app.models.deezer_playlist import DeezerPlaylist
from app.models.device import Device
from app.models.featured import Featured
from app.models.feedback import Feedback
from app.models.final_comparison import FinalComparison
from app.models.friendship import Friendship
from app.models.group import Group, GroupInvite, GroupMember, GroupProposal
from app.models.home_day import HomeDay
from app.models.invite import Invite
from app.models.invite_answer import InviteAnswer
from app.models.invite_ask import InviteAsk
from app.models.playlist import Playlist
from app.models.playlist_cover import PlaylistCover
from app.models.playlist_track import PlaylistTrack
from app.models.playlist_voice import PlaylistVoice
from app.models.put_away import PutAway
from app.models.rate_limit import RateLimit
from app.models.report import Report
from app.models.taste import TastePerson, TasteSpace, TasteTrack
from app.models.told_notice import ToldNotice
from app.models.track import Track
from app.models.user_photo import UserPhoto
from app.models.user_skin import UserSkin

__all__ = [
    "Activity",
    "Album",
    "AlbumRanking",
    "AppUser",
    "AppleAccount",
    "Block",
    "Comparison",
    "DeezerOpening",
    "DeezerPlaylist",
    "Device",
    "Featured",
    "Feedback",
    "FinalComparison",
    "Friendship",
    "Group",
    "GroupInvite",
    "GroupMember",
    "GroupProposal",
    "HomeDay",
    "Invite",
    "InviteAnswer",
    "InviteAsk",
    "Origin",
    "PastDay",
    "Playlist",
    "PlaylistCover",
    "PlaylistTrack",
    "PlaylistVoice",
    "PutAway",
    "RateLimit",
    "Report",
    "TastePerson",
    "TasteSpace",
    "TasteTrack",
    "ToldNotice",
    "Track",
    "UserPhoto",
    "UserSkin",
]
